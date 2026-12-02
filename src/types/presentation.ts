import type { Slide as PptxToJsonSlide, Element as PptxElement, Fill } from 'pptxtojson';

export type AnimationTrigger = 'onClick' | 'withPrevious' | 'afterPrevious' | 'auto';

export type AnimationCategory = 'entrance' | 'emphasis' | 'exit' | 'motion' | 'media';

export type AnimationEffectName =
  | 'appear'
  | 'disappear'
  | 'fade'
  | 'fadeOut'
  | 'flyIn'
  | 'flyOut'
  | 'wipe'
  | 'zoom'
  | 'zoomOut'
  | 'growShrink'
  | 'spin'
  | 'motionPath'
  | 'mediaPlay'
  | 'unsupported';

export type AnimationDirection =
  | 'fromLeft'
  | 'fromRight'
  | 'fromTop'
  | 'fromBottom'
  | 'fromTopLeft'
  | 'fromTopRight'
  | 'fromBottomLeft'
  | 'fromBottomRight'
  | 'in'
  | 'out'
  | null;

export interface SlideAnimationNode {
  id: string;
  targetSpid: string;
  category: AnimationCategory;
  effect: AnimationEffectName;
  rawPresetClass?: string;
  rawPresetId?: number;
  rawPresetSubtype?: number;
  rawFilter?: string;
  direction: AnimationDirection;
  trigger: AnimationTrigger;
  delayMs: number;
  durationMs: number;
  /** 0 = runs automatically on slide entry; 1..N = click-triggered step */
  stepIndex: number;
  scaleFactor?: { x: number; y: number };
  rotationDeg?: number;
  motionPath?: {
    rawPath: string;
    deltaXFraction: number;
    deltaYFraction: number;
  };
  supported: boolean;
  isFallback: boolean;
  supportNote?: string;
}

export interface SlideTransitionInfo {
  rawType: string;
  durationMs: number;
  direction?: string | null;
  supported: boolean;
  isFallback: boolean;
  fallbackType: 'fade' | 'slide' | 'wipe' | 'zoom' | 'none';
  note?: string;
}

export interface CompatibilityIssue {
  slideNumber: number;
  severity: 'info' | 'warning' | 'unsupported';
  category: 'animation' | 'transition' | 'media' | 'element' | 'font';
  title: string;
  detail: string;
}

export interface CompatibilityReport {
  totalSlides: number;
  totalElements: number;
  totalAnimations: number;
  supportedAnimations: number;
  fallbackAnimations: number;
  unsupportedAnimations: number;
  totalTransitions: number;
  nativeTransitions: number;
  fallbackTransitions: number;
  unsupportedTransitions: number;
  usedFonts: string[];
  missingMedia: string[];
  unsupportedElements: string[];
  issues: CompatibilityIssue[];
}

export interface ParsedSlideData {
  index: number;
  slideNumber: number;
  fill: Fill;
  elements: PptxElement[];
  layoutElements: PptxElement[];
  note: string;
  transition: SlideTransitionInfo;
  animations: SlideAnimationNode[];
  maxAnimationStep: number;
}

export interface ParsedPresentation {
  fileName: string;
  fileSizeBytes: number;
  slideCount: number;
  size: {
    width: number;
    height: number;
  };
  themeColors: string[];
  usedFonts: string[];
  slides: ParsedSlideData[];
  compatibility: CompatibilityReport;
  blobUrls: string[];
}

export type RawPptxSlide = PptxToJsonSlide;
export type SlideElement = PptxElement;
