'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { ParsedSlideData, SlideTransitionInfo } from '@/types/presentation';
import { SlideElementRenderer } from './SlideElementRenderer';
import { fillToCss } from './fillStyle';

interface SlideRendererProps {
  slide: ParsedSlideData;
  size: { width: number; height: number };
  currentStep: number;
  direction?: 1 | -1;
  replayKey?: number;
  isThumbnail?: boolean;
  isPlaying?: boolean;
  className?: string;
}

function getTransitionVariants(transition: SlideTransitionInfo, dir: 1 | -1) {
  const dur = Math.min(Math.max(transition.durationMs / 1000, 0.3), 1.8);
  const raw = transition.rawType;

  if (transition.fallbackType === 'none') {
    return {
      initial: { opacity: 1 },
      animate: { opacity: 1 },
      exit: { opacity: 1 },
      transition: { duration: 0.01 },
    };
  }

  if (raw === 'circle') {
    return {
      initial: { clipPath: 'circle(0% at 50% 50%)', opacity: 0.7 },
      animate: { clipPath: 'circle(100% at 50% 50%)', opacity: 1 },
      exit: { opacity: 0 },
      transition: { duration: dur, ease: [0.22, 1, 0.36, 1] as const },
    };
  }

  if (raw === 'curtains' || raw === 'split') {
    return {
      initial: { clipPath: 'inset(0% 50% 0% 50%)', opacity: 0.85 },
      animate: { clipPath: 'inset(0% 0% 0% 0%)', opacity: 1 },
      exit: { opacity: 0 },
      transition: { duration: dur, ease: [0.22, 1, 0.36, 1] as const },
    };
  }

  if (raw === 'prism' || raw === 'fallOver') {
    return {
      initial: { rotateY: dir >= 0 ? 55 : -55, opacity: 0, scale: 0.92 },
      animate: { rotateY: 0, opacity: 1, scale: 1 },
      exit: { rotateY: dir >= 0 ? -35 : 35, opacity: 0, scale: 0.95 },
      transition: { duration: dur, ease: [0.22, 1, 0.36, 1] as const },
    };
  }

  if (transition.fallbackType === 'slide') {
    const offset = dir >= 0 ? '100%' : '-100%';
    const exitOffset = dir >= 0 ? '-35%' : '35%';
    return {
      initial: { x: offset, opacity: 0.4 },
      animate: { x: '0%', opacity: 1 },
      exit: { x: exitOffset, opacity: 0 },
      transition: { duration: dur, ease: [0.22, 1, 0.36, 1] as const },
    };
  }

  if (transition.fallbackType === 'wipe') {
    return {
      initial: { clipPath: 'inset(0% 100% 0% 0%)', opacity: 1 },
      animate: { clipPath: 'inset(0% 0% 0% 0%)', opacity: 1 },
      exit: { opacity: 0 },
      transition: { duration: dur, ease: [0.22, 1, 0.36, 1] as const },
    };
  }

  if (transition.fallbackType === 'zoom') {
    return {
      initial: { scale: 0.85, opacity: 0 },
      animate: { scale: 1, opacity: 1 },
      exit: { scale: 1.06, opacity: 0 },
      transition: { duration: dur, ease: [0.22, 1, 0.36, 1] as const },
    };
  }

  // Default / fade
  return {
    initial: { opacity: 0 },
    animate: { opacity: 1 },
    exit: { opacity: 0 },
    transition: { duration: dur, ease: 'easeInOut' as const },
  };
}

export const SlideRenderer: React.FC<SlideRendererProps> = ({
  slide,
  size,
  currentStep,
  direction = 1,
  replayKey = 0,
  isThumbnail = false,
  isPlaying = false,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateScale = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const s = Math.min(rect.width / size.width, rect.height / size.height);
      setScale(s);
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(el);
    return () => observer.disconnect();
  }, [size.width, size.height]);

  const sortedLayout = useMemo(
    () => [...(slide.layoutElements || [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [slide.layoutElements]
  );

  const sortedElements = useMemo(
    () => [...(slide.elements || [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [slide.elements]
  );

  const stageStyle: React.CSSProperties = {
    width: `${size.width}px`,
    height: `${size.height}px`,
    transform: `scale(${scale})`,
    transformOrigin: 'center center',
    ...fillToCss(slide.fill),
  };

  const renderInner = () => (
    <div
      className="relative overflow-hidden shadow-2xl select-none"
      style={stageStyle}
    >
      {/* Layout / Master elements */}
      {sortedLayout.map((el, idx) => (
        <SlideElementRenderer
          key={`layout-${el.id}-${idx}`}
          element={el}
          animations={[]}
          currentStep={currentStep}
          slideSize={size}
          isThumbnail={isThumbnail}
          isPlaying={false}
        />
      ))}

      {/* Slide elements */}
      {sortedElements.map((el, idx) => (
        <SlideElementRenderer
          key={`el-${el.id}-${idx}`}
          element={el}
          animations={slide.animations}
          currentStep={currentStep}
          slideSize={size}
          isThumbnail={isThumbnail}
          isPlaying={isPlaying}
        />
      ))}
    </div>
  );

  if (isThumbnail) {
    return (
      <div
        ref={containerRef}
        className={`relative w-full h-full flex items-center justify-center overflow-hidden ${className}`}
      >
        {renderInner()}
      </div>
    );
  }

  const variants = getTransitionVariants(slide.transition, direction);

  return (
    <div
      ref={containerRef}
      style={{ perspective: '1200px' }}
      className={`relative w-full h-full flex items-center justify-center overflow-hidden ${className}`}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={`slide-stage-${slide.index}-${replayKey}`}
          className="flex items-center justify-center"
          initial={variants.initial}
          animate={variants.animate}
          exit={variants.exit}
          transition={variants.transition}
        >
          {renderInner()}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
