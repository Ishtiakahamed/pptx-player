'use client';

import React from 'react';
import { motion } from 'framer-motion';
import type { AnimationDirection, SlideAnimationNode } from '@/types/presentation';

interface AnimatedElementWrapperProps {
  spid: string;
  animations: SlideAnimationNode[];
  currentStep: number;
  slideSize: { width: number; height: number };
  isThumbnail?: boolean;
  style?: React.CSSProperties;
  children: React.ReactNode;
}

function getFlyOffset(direction: AnimationDirection, slideSize: { width: number; height: number }) {
  switch (direction) {
    case 'fromLeft':
      return { x: -slideSize.width * 0.55, y: 0 };
    case 'fromRight':
      return { x: slideSize.width * 0.55, y: 0 };
    case 'fromTop':
      return { x: 0, y: -slideSize.height * 0.55 };
    case 'fromBottom':
      return { x: 0, y: slideSize.height * 0.55 };
    case 'fromTopLeft':
      return { x: -slideSize.width * 0.45, y: -slideSize.height * 0.45 };
    case 'fromTopRight':
      return { x: slideSize.width * 0.45, y: -slideSize.height * 0.45 };
    case 'fromBottomLeft':
      return { x: -slideSize.width * 0.45, y: slideSize.height * 0.45 };
    case 'fromBottomRight':
      return { x: slideSize.width * 0.45, y: slideSize.height * 0.45 };
    default:
      return { x: 0, y: slideSize.height * 0.35 };
  }
}

function getWipeClip(direction: AnimationDirection, hidden: boolean): string {
  if (!hidden) return 'inset(0% 0% 0% 0%)';
  switch (direction) {
    case 'fromLeft':
      return 'inset(0% 100% 0% 0%)';
    case 'fromRight':
      return 'inset(0% 0% 0% 100%)';
    case 'fromTop':
      return 'inset(0% 0% 100% 0%)';
    case 'fromBottom':
    default:
      return 'inset(100% 0% 0% 0%)';
  }
}

export const AnimatedElementWrapper: React.FC<AnimatedElementWrapperProps> = ({
  spid,
  animations,
  currentStep,
  slideSize,
  isThumbnail = false,
  style,
  children,
}) => {
  const elAnims = animations.filter((a) => a.targetSpid === spid && a.supported);

  if (isThumbnail || elAnims.length === 0) {
    return (
      <div data-spid={spid} style={style}>
        {children}
      </div>
    );
  }

  const entrance = elAnims.find((a) => a.category === 'entrance');
  const exit = elAnims.find((a) => a.category === 'exit');
  const emphasis = elAnims.filter((a) => a.category === 'emphasis' && a.stepIndex <= currentStep);
  const motions = elAnims.filter((a) => a.category === 'motion' && a.stepIndex <= currentStep);

  const isBeforeEntrance = entrance ? currentStep < entrance.stepIndex : false;
  const isAfterExit = exit ? currentStep >= exit.stepIndex : false;

  let opacity = 1;
  let x = 0;
  let y = 0;
  let scaleX = 1;
  let scaleY = 1;
  let rotate = 0;
  let clipPath = 'inset(0% 0% 0% 0%)';
  let durationSec = 0.45;
  let delaySec = 0;

  if (isBeforeEntrance && entrance) {
    opacity = 0;
    durationSec = 0.01;
    if (entrance.effect === 'flyIn') {
      const off = getFlyOffset(entrance.direction, slideSize);
      x = off.x;
      y = off.y;
    } else if (entrance.effect === 'zoom') {
      scaleX = 0.35;
      scaleY = 0.35;
    } else if (entrance.effect === 'wipe') {
      clipPath = getWipeClip(entrance.direction, true);
      opacity = 1;
    }
  } else if (entrance && currentStep === entrance.stepIndex) {
    durationSec = entrance.effect === 'appear' ? 0.01 : Math.max(entrance.durationMs / 1000, 0.12);
    delaySec = entrance.delayMs / 1000;
  }

  // Apply active emphasis
  for (const emp of emphasis) {
    if (emp.effect === 'spin') {
      rotate += emp.rotationDeg ?? 360;
    } else if (emp.effect === 'growShrink' && emp.scaleFactor) {
      scaleX *= emp.scaleFactor.x;
      scaleY *= emp.scaleFactor.y;
    }
    if (emp.stepIndex === currentStep) {
      durationSec = Math.max(emp.durationMs / 1000, 0.2);
      delaySec = emp.delayMs / 1000;
    }
  }

  // Apply active motion paths
  for (const mot of motions) {
    if (mot.motionPath) {
      x += mot.motionPath.deltaXFraction * slideSize.width;
      y += mot.motionPath.deltaYFraction * slideSize.height;
    }
    if (mot.stepIndex === currentStep) {
      durationSec = Math.max(mot.durationMs / 1000, 0.25);
      delaySec = mot.delayMs / 1000;
    }
  }

  // Apply exit if reached
  if (isAfterExit && exit) {
    opacity = 0;
    if (exit.effect === 'flyOut') {
      const off = getFlyOffset(exit.direction, slideSize);
      x += off.x;
      y += off.y;
    } else if (exit.effect === 'zoomOut') {
      scaleX = 0.2;
      scaleY = 0.2;
    }
    if (currentStep === exit.stepIndex) {
      durationSec = exit.effect === 'disappear' ? 0.01 : Math.max(exit.durationMs / 1000, 0.15);
      delaySec = exit.delayMs / 1000;
    }
  }

  return (
    <motion.div
      data-spid={spid}
      style={{
        ...style,
        pointerEvents: isBeforeEntrance || isAfterExit ? 'none' : style?.pointerEvents,
      }}
      initial={false}
      animate={{
        opacity,
        x,
        y,
        scaleX,
        scaleY,
        rotate,
        clipPath,
      }}
      transition={{
        duration: durationSec,
        delay: delaySec,
        ease: [0.22, 1, 0.36, 1],
      }}
    >
      {children}
    </motion.div>
  );
};
