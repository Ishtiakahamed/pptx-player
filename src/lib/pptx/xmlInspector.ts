import JSZip from 'jszip';
import type {
  CompatibilityIssue,
  SlideAnimationNode,
  SlideTransitionInfo,
} from '@/types/presentation';
import { parseSlideTiming, parseSlideTransition } from './animationParser';

export interface SlideXmlInspection {
  slideNumber: number;
  transition: SlideTransitionInfo;
  animations: SlideAnimationNode[];
  maxAnimationStep: number;
  issues: CompatibilityIssue[];
  missingMedia: string[];
  unsupportedElements: string[];
}

export interface PptxXmlInspectionResult {
  slideCount: number;
  slides: SlideXmlInspection[];
  issues: CompatibilityIssue[];
  missingMedia: string[];
  unsupportedElements: string[];
}

function resolveZipTarget(baseFolder: string, target: string): string {
  if (target.startsWith('/')) return target.slice(1);
  const parts = baseFolder.split('/').filter(Boolean);
  const targetParts = target.split('/');
  for (const part of targetParts) {
    if (part === '..') parts.pop();
    else if (part !== '.') parts.push(part);
  }
  return parts.join('/');
}

export async function inspectPptxXml(buffer: ArrayBuffer): Promise<PptxXmlInspectionResult> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buffer);
  } catch {
    throw new Error('Invalid or corrupted PPTX archive: unable to open ZIP container.');
  }

  if (!zip.file('[Content_Types].xml') || !zip.file('ppt/presentation.xml')) {
    throw new Error(
      'Invalid PPTX structure: missing [Content_Types].xml or ppt/presentation.xml.'
    );
  }

  const slideFiles = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name))
    .sort((a, b) => {
      const numA = Number(a.match(/slide(\d+)\.xml$/)?.[1] || 0);
      const numB = Number(b.match(/slide(\d+)\.xml$/)?.[1] || 0);
      return numA - numB;
    });

  if (slideFiles.length === 0) {
    throw new Error('No slides found inside ppt/slides/ in this PPTX file.');
  }

  const parser = new DOMParser();
  const slides: SlideXmlInspection[] = [];
  const allIssues: CompatibilityIssue[] = [];
  const allMissingMedia: string[] = [];
  const allUnsupportedElements: string[] = [];

  for (const slidePath of slideFiles) {
    const slideNumber = Number(slidePath.match(/slide(\d+)\.xml$/)?.[1] || 0);
    const xmlStr = await zip.file(slidePath)!.async('string');
    const doc = parser.parseFromString(xmlStr, 'application/xml');

    const parseError = doc.querySelector('parsererror');
    const slideIssues: CompatibilityIssue[] = [];
    const slideMissingMedia: string[] = [];
    const slideUnsupportedElements: string[] = [];

    if (parseError) {
      slideIssues.push({
        slideNumber,
        severity: 'warning',
        category: 'element',
        title: 'XML Parse Warning',
        detail: `Slide ${slideNumber} XML had malformed nodes; partial rendering attempted.`,
      });
    }

    // 1. Transition & Timing
    let transition: SlideTransitionInfo = {
      rawType: 'none',
      durationMs: 0,
      supported: true,
      isFallback: false,
      fallbackType: 'none',
    };
    let animations: SlideAnimationNode[] = [];
    let maxAnimationStep = 0;

    try {
      transition = parseSlideTransition(doc);
      if (transition.rawType !== 'none' && (transition.isFallback || !transition.supported)) {
        slideIssues.push({
          slideNumber,
          severity: transition.supported ? 'warning' : 'unsupported',
          category: 'transition',
          title: `Transition "${transition.rawType}" (${transition.durationMs}ms)`,
          detail:
            transition.note ||
            `Transition "${transition.rawType}" is approximated using a 2D fallback.`,
        });
      }
    } catch (err) {
      slideIssues.push({
        slideNumber,
        severity: 'warning',
        category: 'transition',
        title: 'Transition Parse Error',
        detail: err instanceof Error ? err.message : 'Failed to parse slide transition.',
      });
    }

    try {
      const timingRes = parseSlideTiming(doc);
      animations = timingRes.animations;
      maxAnimationStep = timingRes.maxStep;

      for (const anim of animations) {
        if (!anim.supported || anim.isFallback) {
          slideIssues.push({
            slideNumber,
            severity: anim.supported ? 'warning' : 'unsupported',
            category: 'animation',
            title: `Animation on shape #${anim.targetSpid} (${anim.effect})`,
            detail: anim.supportNote || 'Unsupported or fallback animation effect.',
          });
        }
      }
    } catch (err) {
      slideIssues.push({
        slideNumber,
        severity: 'warning',
        category: 'animation',
        title: 'Animation Timing Parse Error',
        detail: err instanceof Error ? err.message : 'Failed to parse <p:timing> sequence.',
      });
    }

    // 2. Inspect slide relationships (_rels/slideN.xml.rels) for media & missing assets
    const relsPath = `ppt/slides/_rels/slide${slideNumber}.xml.rels`;
    const relsFile = zip.file(relsPath);
    if (relsFile) {
      const relsXml = await relsFile.async('string');
      const relsDoc = parser.parseFromString(relsXml, 'application/xml');
      const rels = Array.from(relsDoc.getElementsByTagName('Relationship'));
      for (const rel of rels) {
        const type = rel.getAttribute('Type') || '';
        const target = rel.getAttribute('Target') || '';
        const targetMode = rel.getAttribute('TargetMode') || '';
        if (targetMode === 'External') continue;

        if (
          type.includes('/image') ||
          type.includes('/video') ||
          type.includes('/audio') ||
          type.includes('/media')
        ) {
          const resolved = resolveZipTarget('ppt/slides', target);
          if (!zip.file(resolved)) {
            slideMissingMedia.push(resolved);
            slideIssues.push({
              slideNumber,
              severity: 'warning',
              category: 'media',
              title: 'Missing Media Target',
              detail: `Referenced media "${resolved}" was not found in archive.`,
            });
          } else if (/\.(wdp|emf|wmf)$/i.test(resolved)) {
            slideUnsupportedElements.push(resolved);
            slideIssues.push({
              slideNumber,
              severity: 'warning',
              category: 'media',
              title: `Non-Browser Media Format (${resolved.split('.').pop()?.toUpperCase()})`,
              detail: `Media "${resolved}" uses a legacy Windows/Office format that browsers cannot decode natively.`,
            });
          }
        }
      }
    }

    // 3. Detect unsupported OOXML elements (OLE objects, 3D models)
    if (xmlStr.includes(':oleObj')) {
      slideUnsupportedElements.push(`Slide ${slideNumber}: Embedded OLE Object`);
      slideIssues.push({
        slideNumber,
        severity: 'unsupported',
        category: 'element',
        title: 'Embedded OLE Object',
        detail: 'Embedded OLE objects (e.g. Excel/Word active objects) are not supported in browser.',
      });
    }
    if (xmlStr.includes('model3d')) {
      slideUnsupportedElements.push(`Slide ${slideNumber}: 3D Model`);
      slideIssues.push({
        slideNumber,
        severity: 'unsupported',
        category: 'element',
        title: '3D Model Element',
        detail: 'PowerPoint 3D models are not supported in browser.',
      });
    }

    slides.push({
      slideNumber,
      transition,
      animations,
      maxAnimationStep,
      issues: slideIssues,
      missingMedia: slideMissingMedia,
      unsupportedElements: slideUnsupportedElements,
    });

    allIssues.push(...slideIssues);
    allMissingMedia.push(...slideMissingMedia);
    allUnsupportedElements.push(...slideUnsupportedElements);
  }

  return {
    slideCount: slideFiles.length,
    slides,
    issues: allIssues,
    missingMedia: Array.from(new Set(allMissingMedia)),
    unsupportedElements: Array.from(new Set(allUnsupportedElements)),
  };
}
