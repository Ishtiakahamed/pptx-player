import { parse as parsePptx } from 'pptxtojson';
import type { Element as PptxElement } from 'pptxtojson';
import type {
  CompatibilityReport,
  ParsedPresentation,
  ParsedSlideData,
} from '@/types/presentation';
import { inspectPptxXml } from './xmlInspector';

export interface LoadProgress {
  percent: number;
  stage: string;
}

const MAX_FILE_SIZE_BYTES = 250 * 1024 * 1024; // 250 MB browser safety cap

function collectBlobUrls(elements: PptxElement[], out: Set<string>) {
  for (const el of elements) {
    if ('fill' in el && el.fill?.type === 'image' && el.fill.value?.blob?.startsWith('blob:')) {
      out.add(el.fill.value.blob);
    }
    if (el.type === 'image') {
      if (el.blob && el.blob.startsWith('blob:')) out.add(el.blob);
    } else if (el.type === 'video' || el.type === 'audio') {
      if (el.blob && el.blob.startsWith('blob:')) out.add(el.blob);
    } else if (el.type === 'math') {
      if (el.picBlob && el.picBlob.startsWith('blob:')) out.add(el.picBlob);
    } else if (el.type === 'group') {
      collectBlobUrls(el.elements, out);
    }
  }
}

export function cleanupPresentation(presentation: ParsedPresentation | null) {
  if (!presentation) return;
  for (const url of presentation.blobUrls) {
    try {
      URL.revokeObjectURL(url);
    } catch {
      // Ignore already revoked URLs
    }
  }
}

export async function loadPptxFile(
  file: File,
  onProgress?: (progress: LoadProgress) => void
): Promise<ParsedPresentation> {
  // 1. Validate extension and size
  const lowerName = file.name.toLowerCase();
  if (!lowerName.endsWith('.pptx')) {
    throw new Error('Invalid file type. Please upload a .pptx PowerPoint presentation.');
  }
  if (file.size === 0) {
    throw new Error('The selected file is empty (0 bytes).');
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error(
      `File is too large (${(file.size / (1024 * 1024)).toFixed(1)} MB). Maximum supported browser size is 250 MB.`
    );
  }

  onProgress?.({ percent: 10, stage: 'Reading PPTX file locally...' });
  const buffer = await file.arrayBuffer();

  // Check ZIP magic bytes ("PK")
  const header = new Uint8Array(buffer.slice(0, 2));
  if (header[0] !== 0x50 || header[1] !== 0x4b) {
    throw new Error(
      'Invalid PPTX file: missing ZIP signature. Legacy .ppt binary files are not supported.'
    );
  }

  onProgress?.({ percent: 35, stage: 'Inspecting slide XML, transitions & timing...' });
  const xmlInspection = await inspectPptxXml(buffer);

  onProgress?.({ percent: 65, stage: 'Parsing slide elements, shapes & media...' });
  let parsed;
  try {
    parsed = await parsePptx(buffer, {
      imageMode: 'blob',
      videoMode: 'blob',
      audioMode: 'blob',
    });
  } catch (err) {
    throw new Error(
      `Failed to parse presentation content: ${err instanceof Error ? err.message : 'Unknown error'}`
    );
  }

  onProgress?.({ percent: 90, stage: 'Building compatibility report...' });

  const blobSet = new Set<string>();
  let totalElements = 0;
  let totalAnimations = 0;
  let supportedAnimations = 0;
  let fallbackAnimations = 0;
  let unsupportedAnimations = 0;
  let totalTransitions = 0;
  let nativeTransitions = 0;
  let fallbackTransitions = 0;
  let unsupportedTransitions = 0;

  const slides: ParsedSlideData[] = parsed.slides.map((rawSlide, idx) => {
    const xmlSlide = xmlInspection.slides[idx];
    const elements = rawSlide.elements || [];
    const layoutElements = rawSlide.layoutElements || [];

    totalElements += elements.length;
    collectBlobUrls(elements, blobSet);
    collectBlobUrls(layoutElements, blobSet);

    const transition = xmlSlide?.transition ?? {
      rawType: 'none',
      durationMs: 0,
      direction: null,
      supported: true,
      isFallback: false,
      fallbackType: 'none',
    };

    if (transition.rawType !== 'none') {
      totalTransitions += 1;
      if (!transition.supported) unsupportedTransitions += 1;
      else if (transition.isFallback) fallbackTransitions += 1;
      else nativeTransitions += 1;
    }

    const animations = xmlSlide?.animations ?? [];
    for (const anim of animations) {
      totalAnimations += 1;
      if (!anim.supported) unsupportedAnimations += 1;
      else if (anim.isFallback) fallbackAnimations += 1;
      else supportedAnimations += 1;
    }

    return {
      index: idx,
      slideNumber: idx + 1,
      fill: rawSlide.fill,
      elements,
      layoutElements,
      note: rawSlide.note || '',
      transition,
      animations,
      maxAnimationStep: xmlSlide?.maxAnimationStep ?? 0,
    };
  });

  const usedFonts = parsed.usedFonts || [];
  const issues = [...xmlInspection.issues];
  if (usedFonts.length > 0) {
    issues.push({
      slideNumber: 0,
      severity: 'info',
      category: 'font',
      title: `Presentation Fonts (${usedFonts.length})`,
      detail: `Uses: ${usedFonts.join(', ')}. System/browser font substitution applies if a font is not installed locally.`,
    });
  }

  const compatibility: CompatibilityReport = {
    totalSlides: slides.length,
    totalElements,
    totalAnimations,
    supportedAnimations,
    fallbackAnimations,
    unsupportedAnimations,
    totalTransitions,
    nativeTransitions,
    fallbackTransitions,
    unsupportedTransitions,
    usedFonts,
    missingMedia: xmlInspection.missingMedia,
    unsupportedElements: xmlInspection.unsupportedElements,
    issues,
  };

  onProgress?.({ percent: 100, stage: 'Presentation ready' });

  return {
    fileName: file.name,
    fileSizeBytes: file.size,
    slideCount: slides.length,
    size: parsed.size || { width: 960, height: 540 },
    themeColors: parsed.themeColors || [],
    usedFonts,
    slides,
    compatibility,
    blobUrls: Array.from(blobSet),
  };
}
