import type {
  AnimationCategory,
  AnimationDirection,
  AnimationEffectName,
  AnimationTrigger,
  SlideAnimationNode,
  SlideTransitionInfo,
} from '@/types/presentation';

function getElementsByLocalName(root: Element | Document, localName: string): Element[] {
  const result: Element[] = [];
  const walk = (node: Element) => {
    for (let i = 0; i < node.children.length; i++) {
      const child = node.children[i];
      if (child.localName === localName) {
        result.push(child);
      }
      walk(child);
    }
  };
  if ('documentElement' in root && root.documentElement) {
    if (root.documentElement.localName === localName) result.push(root.documentElement);
    walk(root.documentElement);
  } else if ('children' in root) {
    walk(root as Element);
  }
  return result;
}

function getDirectChild(parent: Element, localName: string): Element | null {
  for (let i = 0; i < parent.children.length; i++) {
    if (parent.children[i].localName === localName) {
      return parent.children[i];
    }
  }
  return null;
}

function getDirectChildren(parent: Element, localName: string): Element[] {
  const out: Element[] = [];
  for (let i = 0; i < parent.children.length; i++) {
    if (parent.children[i].localName === localName) {
      out.push(parent.children[i]);
    }
  }
  return out;
}

function getAttrAnyNs(el: Element, localAttr: string): string | null {
  for (let i = 0; i < el.attributes.length; i++) {
    const attr = el.attributes[i];
    if (attr.localName === localAttr || attr.name === localAttr) {
      return attr.value;
    }
  }
  return null;
}

function parseDurationMs(raw: string | null, fallback = 500): number {
  if (!raw || raw === 'indefinite') return fallback;
  const num = Number(raw);
  return Number.isFinite(num) && num >= 0 ? num : fallback;
}

/**
 * Parses <p:transition> from a slide XML document.
 * Honest about native 2D web support vs. fallback approximations for 3D/Office transitions.
 */
export function parseSlideTransition(doc: Document): SlideTransitionInfo {
  const transEls = getElementsByLocalName(doc, 'transition');
  if (transEls.length === 0) {
    return {
      rawType: 'none',
      durationMs: 0,
      direction: null,
      supported: true,
      isFallback: false,
      fallbackType: 'none',
    };
  }

  const transEl = transEls[0];
  const spd = transEl.getAttribute('spd') || 'med';
  const p14Dur = getAttrAnyNs(transEl, 'dur');
  const speedMap: Record<string, number> = { fast: 400, med: 700, slow: 1200 };
  const durationMs = p14Dur ? parseDurationMs(p14Dur, 700) : speedMap[spd] ?? 700;

  let rawType = 'fade';
  let direction: string | null = null;

  for (let i = 0; i < transEl.children.length; i++) {
    const child = transEl.children[i];
    if (child.localName === 'sndAc' || child.localName === 'extLst') continue;
    if (child.localName === 'prstTrans') {
      rawType = child.getAttribute('prst') || 'fade';
    } else {
      rawType = child.localName;
    }
    direction = child.getAttribute('dir') || child.getAttribute('option') || null;
    break;
  }

  // Native 2D web transitions we can reproduce faithfully
  const nativeMap: Record<string, 'fade' | 'slide' | 'wipe' | 'zoom' | 'none'> = {
    fade: 'fade',
    dissolve: 'fade',
    reveal: 'fade',
    push: 'slide',
    cover: 'slide',
    pull: 'slide',
    uncover: 'slide',
    pan: 'slide',
    wipe: 'wipe',
    blinds: 'wipe',
    split: 'wipe',
    circle: 'zoom',
    diamond: 'zoom',
    zoom: 'zoom',
    none: 'none',
  };

  if (rawType in nativeMap) {
    return {
      rawType,
      durationMs,
      direction,
      supported: true,
      isFallback: false,
      fallbackType: nativeMap[rawType],
    };
  }

  // Complex 3D / shader / Morph transitions that browsers cannot natively replicate 1:1
  const fallbackMap: Record<
    string,
    { type: 'fade' | 'slide' | 'wipe' | 'zoom'; note: string }
  > = {
    curtains: {
      type: 'fade',
      note: '3D Curtains transition approximated with smooth cross-fade fallback.',
    },
    airplane: {
      type: 'slide',
      note: '3D Airplane transition approximated with directional slide fallback.',
    },
    origami: {
      type: 'fade',
      note: '3D Origami transition approximated with cross-fade fallback.',
    },
    fallOver: {
      type: 'slide',
      note: '3D Fall Over transition approximated with slide fallback.',
    },
    prism: {
      type: 'slide',
      note: '3D Prism transition approximated with slide fallback.',
    },
    morph: {
      type: 'fade',
      note: 'PowerPoint Morph (p159:morph) approximated with cross-fade fallback.',
    },
    ripple: {
      type: 'fade',
      note: 'Shader Ripple transition approximated with cross-fade fallback.',
    },
    checker: {
      type: 'wipe',
      note: 'Checkerboard transition approximated with wipe/fade fallback.',
    },
    random: {
      type: 'fade',
      note: 'Random transition approximated with cross-fade fallback.',
    },
  };

  const fb = fallbackMap[rawType];
  if (fb) {
    return {
      rawType,
      durationMs,
      direction,
      supported: true,
      isFallback: true,
      fallbackType: fb.type,
      note: fb.note,
    };
  }

  return {
    rawType,
    durationMs,
    direction,
    supported: false,
    isFallback: true,
    fallbackType: 'fade',
    note: `Unsupported PowerPoint transition "${rawType}" — using cross-fade fallback.`,
  };
}

function mapSubtypeToDirection(presetId: number, subtype: number | undefined): AnimationDirection {
  if (subtype === undefined) return null;
  // Standard OOXML Fly/Wipe direction subtypes:
  // 1=top, 2=right, 4=bottom, 8=left, 3=top-right, 6=bottom-right, 9=top-left, 12=bottom-left
  // Zoom: 16=in, 32=out
  if (presetId === 23) {
    if (subtype === 32) return 'out';
    return 'in';
  }
  switch (subtype) {
    case 1:
      return 'fromTop';
    case 2:
      return 'fromRight';
    case 4:
      return 'fromBottom';
    case 8:
      return 'fromLeft';
    case 3:
      return 'fromTopRight';
    case 6:
      return 'fromBottomRight';
    case 9:
      return 'fromTopLeft';
    case 12:
      return 'fromBottomLeft';
    default:
      return null;
  }
}

function mapFilterToDirection(filter: string | null): AnimationDirection {
  if (!filter) return null;
  const f = filter.toLowerCase();
  if (f.includes('fromleft') || f.includes('(left)')) return 'fromLeft';
  if (f.includes('fromright') || f.includes('(right)')) return 'fromRight';
  if (f.includes('fromtop') || f.includes('(up)')) return 'fromTop';
  if (f.includes('frombottom') || f.includes('(down)')) return 'fromBottom';
  if (f.includes('(in)')) return 'in';
  if (f.includes('(out)')) return 'out';
  return null;
}

function mapPresetToEffect(
  presetClass: string | undefined,
  presetId: number | undefined,
  hasMotion: boolean,
  hasRot: boolean,
  hasScale: boolean,
  filter: string | null,
  isMedia: boolean
): {
  category: AnimationCategory;
  effect: AnimationEffectName;
  supported: boolean;
  isFallback: boolean;
  supportNote?: string;
} {
  if (isMedia || presetClass === 'mediacall') {
    return { category: 'media', effect: 'mediaPlay', supported: true, isFallback: false };
  }
  if (hasMotion || presetClass === 'path') {
    return { category: 'motion', effect: 'motionPath', supported: true, isFallback: false };
  }
  if (hasRot || (presetClass === 'emph' && presetId === 8)) {
    return { category: 'emphasis', effect: 'spin', supported: true, isFallback: false };
  }
  if (hasScale || (presetClass === 'emph' && presetId === 6)) {
    return { category: 'emphasis', effect: 'growShrink', supported: true, isFallback: false };
  }

  const cls = presetClass || 'entr';
  const category: AnimationCategory =
    cls === 'exit' ? 'exit' : cls === 'emph' ? 'emphasis' : 'entrance';

  if (presetId === 1) {
    return {
      category,
      effect: category === 'exit' ? 'disappear' : 'appear',
      supported: true,
      isFallback: false,
    };
  }
  if (presetId === 10 || (filter && filter.toLowerCase().startsWith('fade'))) {
    return {
      category,
      effect: category === 'exit' ? 'fadeOut' : 'fade',
      supported: true,
      isFallback: false,
    };
  }
  if (presetId === 2) {
    return {
      category,
      effect: category === 'exit' ? 'flyOut' : 'flyIn',
      supported: true,
      isFallback: false,
    };
  }
  if (presetId === 22 || (filter && filter.toLowerCase().startsWith('wipe'))) {
    return {
      category,
      effect: 'wipe',
      supported: true,
      isFallback: false,
    };
  }
  if (presetId === 23) {
    return {
      category,
      effect: category === 'exit' ? 'zoomOut' : 'zoom',
      supported: true,
      isFallback: false,
    };
  }
  if (presetId === 53 || presetId === 42) {
    // Float In / Rise Up -> Fly In + Fade approximation
    return {
      category,
      effect: category === 'exit' ? 'flyOut' : 'flyIn',
      supported: true,
      isFallback: true,
      supportNote: `Preset ID ${presetId} (Float/Rise) approximated with Fly + Fade.`,
    };
  }

  if (presetId === undefined && !filter) {
    return {
      category,
      effect: 'unsupported',
      supported: false,
      isFallback: false,
      supportNote: `Unrecognized animation node (class=${cls}, no presetID).`,
    };
  }

  return {
    category,
    effect: 'unsupported',
    supported: false,
    isFallback: false,
    supportNote: `Unsupported PowerPoint preset (class=${cls}, presetID=${presetId ?? 'none'}, filter=${filter ?? 'none'}).`,
  };
}

function parseMotionDeltas(rawPath: string): { deltaXFraction: number; deltaYFraction: number } {
  // PowerPoint paths use normalized coordinates like "M 0 0 L 0.25 0.1 E"
  const nums = rawPath.match(/-?\d*\.?\d+/g)?.map(Number) || [];
  if (nums.length >= 4) {
    const startX = nums[0];
    const startY = nums[1];
    const endX = nums[nums.length - 2];
    const endY = nums[nums.length - 1];
    return {
      deltaXFraction: endX - startX,
      deltaYFraction: endY - startY,
    };
  }
  return { deltaXFraction: 0, deltaYFraction: 0 };
}

/**
 * Parses <p:timing> from a slide XML document into ordered SlideAnimationNode items.
 */
export function parseSlideTiming(doc: Document): {
  animations: SlideAnimationNode[];
  maxStep: number;
} {
  const timingEls = getElementsByLocalName(doc, 'timing');
  if (timingEls.length === 0) {
    return { animations: [], maxStep: 0 };
  }

  const animations: SlideAnimationNode[] = [];
  let nodeCounter = 0;
  let currentStep = 0;

  const inspectBehaviorPar = (
    parEl: Element,
    stepIndex: number,
    trigger: AnimationTrigger,
    inheritedDelayMs: number
  ): number => {
    const cTn = getDirectChild(parEl, 'cTn');
    if (!cTn) return 0;

    const presetClass = cTn.getAttribute('presetClass') || undefined;
    const presetIdAttr = cTn.getAttribute('presetID');
    const presetId = presetIdAttr ? Number(presetIdAttr) : undefined;
    const presetSubtypeAttr = cTn.getAttribute('presetSubtype');
    const presetSubtype = presetSubtypeAttr ? Number(presetSubtypeAttr) : undefined;
    const nodeType = cTn.getAttribute('nodeType') || undefined;

    // Delay from stCondLst
    let localDelay = 0;
    const stCondLst = getDirectChild(cTn, 'stCondLst');
    if (stCondLst) {
      const cond = getDirectChild(stCondLst, 'cond');
      if (cond) {
        localDelay = parseDurationMs(cond.getAttribute('delay'), 0);
      }
    }

    const totalDelay = inheritedDelayMs + localDelay;

    // Inspect child animations (set, anim, animEffect, animMotion, animRot, animScale, video, audio)
    const childTnLst = getDirectChild(cTn, 'childTnLst');
    if (!childTnLst) return 0;

    let targetSpid: string | null = null;
    let maxDur = 0;
    let filter: string | null = null;
    let hasMotion = false;
    let motionPathData: SlideAnimationNode['motionPath'] | undefined;
    let hasRot = false;
    let rotationDeg: number | undefined;
    let hasScale = false;
    let scaleFactor: { x: number; y: number } | undefined;
    let isMedia = false;

    const childNodes = Array.from(childTnLst.children);
    for (const child of childNodes) {
      const ln = child.localName;
      if (ln === 'par') {
        // Nested par inside a step
        const nestedTrigger: AnimationTrigger =
          nodeType === 'afterEffect'
            ? 'afterPrevious'
            : nodeType === 'withEffect'
              ? 'withPrevious'
              : trigger;
        const dur = inspectBehaviorPar(child, stepIndex, nestedTrigger, totalDelay);
        maxDur = Math.max(maxDur, dur);
        continue;
      }

      const cBhvr =
        getDirectChild(child, 'cBhvr') ||
        getDirectChild(child, 'cMediaNode');
      const innerCTn = cBhvr ? getDirectChild(cBhvr, 'cTn') : null;
      const durMs = parseDurationMs(innerCTn?.getAttribute('dur') || null, ln === 'set' ? 0 : 500);
      maxDur = Math.max(maxDur, durMs);

      if (cBhvr) {
        const tgtEl = getDirectChild(cBhvr, 'tgtEl');
        const spTgt = tgtEl ? getDirectChild(tgtEl, 'spTgt') : null;
        if (spTgt) {
          targetSpid = spTgt.getAttribute('spid');
        }
      }

      if (ln === 'animEffect') {
        filter = child.getAttribute('filter') || filter;
      } else if (ln === 'animMotion') {
        hasMotion = true;
        const rawPath = child.getAttribute('path') || '';
        const deltas = parseMotionDeltas(rawPath);
        motionPathData = { rawPath, ...deltas };
      } else if (ln === 'animRot') {
        hasRot = true;
        const byAttr = child.getAttribute('by');
        if (byAttr) {
          rotationDeg = Number(byAttr) / 60000;
        }
      } else if (ln === 'animScale') {
        hasScale = true;
        const byEl = getDirectChild(child, 'by');
        if (byEl) {
          scaleFactor = {
            x: Number(byEl.getAttribute('x') || '100000') / 100000,
            y: Number(byEl.getAttribute('y') || '100000') / 100000,
          };
        }
      } else if (ln === 'video' || ln === 'audio') {
        isMedia = true;
      }
    }

    if (targetSpid) {
      const mapped = mapPresetToEffect(
        presetClass,
        presetId,
        hasMotion,
        hasRot,
        hasScale,
        filter,
        isMedia
      );
      const direction =
        mapSubtypeToDirection(presetId ?? 0, presetSubtype) ?? mapFilterToDirection(filter);

      nodeCounter += 1;
      animations.push({
        id: `anim-${nodeCounter}-sp-${targetSpid}`,
        targetSpid,
        category: mapped.category,
        effect: mapped.effect,
        rawPresetClass: presetClass,
        rawPresetId: presetId,
        rawPresetSubtype: presetSubtype,
        rawFilter: filter || undefined,
        direction,
        trigger,
        delayMs: totalDelay,
        durationMs: maxDur || 500,
        stepIndex,
        scaleFactor,
        rotationDeg,
        motionPath: motionPathData,
        supported: mapped.supported,
        isFallback: mapped.isFallback,
        supportNote: mapped.supportNote,
      });
    }

    return maxDur;
  };

  // Walk mainSeq or top-level media nodes
  const seqs = getElementsByLocalName(timingEls[0], 'seq');
  for (const seq of seqs) {
    const seqCTn = getDirectChild(seq, 'cTn');
    const seqNodeType = seqCTn?.getAttribute('nodeType');
    if (seqNodeType && seqNodeType !== 'mainSeq' && seqNodeType !== 'interactiveSeq') continue;

    const seqChildren = seqCTn ? getDirectChild(seqCTn, 'childTnLst') : null;
    if (!seqChildren) continue;

    // Each child <p:par> in mainSeq is a click-triggered group (or auto group)
    const clickGroups = getDirectChildren(seqChildren, 'par');
    for (const clickGroup of clickGroups) {
      const cgCTn = getDirectChild(clickGroup, 'cTn');
      const cgChildren = cgCTn ? getDirectChild(cgCTn, 'childTnLst') : null;
      if (!cgChildren) continue;

      currentStep += 1;
      let accumulatedAfterDelay = 0;

      const effectPars = getDirectChildren(cgChildren, 'par');
      for (let i = 0; i < effectPars.length; i++) {
        const effPar = effectPars[i];
        const effCTn = getDirectChild(effPar, 'cTn');
        const effNodeType = effCTn?.getAttribute('nodeType') || 'clickEffect';

        let trigger: AnimationTrigger = 'onClick';
        if (effNodeType === 'withEffect') trigger = 'withPrevious';
        else if (effNodeType === 'afterEffect') trigger = 'afterPrevious';

        const dur = inspectBehaviorPar(
          effPar,
          currentStep,
          i === 0 && trigger === 'onClick' ? 'onClick' : trigger,
          trigger === 'afterPrevious' ? accumulatedAfterDelay : 0
        );

        accumulatedAfterDelay += dur;
      }
    }
  }

  // Also check top-level <p:video> / <p:audio> directly under tmRoot (like Slide 4 in Animsted TE.pptx)
  const tmRoots = getElementsByLocalName(timingEls[0], 'cTn').filter(
    (el) => el.getAttribute('nodeType') === 'tmRoot'
  );
  for (const root of tmRoots) {
    const childTnLst = getDirectChild(root, 'childTnLst');
    if (!childTnLst) continue;
    for (const child of Array.from(childTnLst.children)) {
      if (child.localName === 'video' || child.localName === 'audio') {
        const cMedia = getDirectChild(child, 'cMediaNode');
        const tgtEl = cMedia ? getDirectChild(cMedia, 'tgtEl') : null;
        const spTgt = tgtEl ? getDirectChild(tgtEl, 'spTgt') : null;
        const spid = spTgt?.getAttribute('spid');
        if (spid) {
          nodeCounter += 1;
          animations.push({
            id: `anim-${nodeCounter}-media-${spid}`,
            targetSpid: spid,
            category: 'media',
            effect: 'mediaPlay',
            direction: null,
            trigger: 'auto',
            delayMs: 0,
            durationMs: 0,
            stepIndex: 0,
            supported: true,
            isFallback: false,
            supportNote: 'Embedded media timing node (cMediaNode).',
          });
        }
      }
    }
  }

  return { animations, maxStep: currentStep };
}
