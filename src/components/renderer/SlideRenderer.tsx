'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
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

const StaticSlideCanvas: React.FC<{
  slide: ParsedSlideData;
  size: { width: number; height: number };
  currentStep: number;
  isThumbnail?: boolean;
  isPlaying?: boolean;
}> = ({ slide, size, currentStep, isThumbnail = false, isPlaying = false }) => {
  const sortedLayout = useMemo(
    () => [...(slide.layoutElements || [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [slide.layoutElements]
  );
  const sortedElements = useMemo(
    () => [...(slide.elements || [])].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
    [slide.elements]
  );

  return (
    <div
      className="relative overflow-hidden select-none"
      style={{
        width: `${size.width}px`,
        height: `${size.height}px`,
        ...fillToCss(slide.fill),
      }}
    >
      {sortedLayout.map((el, idx) => (
        <SlideElementRenderer
          key={`layout-${slide.index}-${el.id}-${idx}`}
          element={el}
          animations={[]}
          currentStep={currentStep}
          slideSize={size}
          isThumbnail={isThumbnail}
          isPlaying={false}
        />
      ))}
      {sortedElements.map((el, idx) => (
        <SlideElementRenderer
          key={`el-${slide.index}-${el.id}-${idx}`}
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
};

function getDirectionalOffset(transDir: string | null | undefined, dir: 1 | -1) {
  if (transDir === 'u') return { x: 0, y: dir >= 0 ? '100%' : '-100%' };
  if (transDir === 'd') return { x: 0, y: dir >= 0 ? '-100%' : '100%' };
  if (transDir === 'r') return { x: dir >= 0 ? '-100%' : '100%', y: 0 };
  if (transDir === 'l') return { x: dir >= 0 ? '100%' : '-100%', y: 0 };
  return { x: dir >= 0 ? '100%' : '-100%', y: 0 };
}

function invertOffset(off: { x: string | number; y: string | number }) {
  const inv = (v: string | number) =>
    typeof v === 'string' && v.startsWith('-') ? v.slice(1) : v === 0 ? 0 : `-${v}`;
  return { x: inv(off.x), y: inv(off.y) };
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
  const [prevSlide, setPrevSlide] = useState<ParsedSlideData | null>(null);
  const [transitionId, setTransitionId] = useState(0);
  const lastSlideRef = useRef<{ index: number; replay: number; slide: ParsedSlideData }>({
    index: slide.index,
    replay: replayKey,
    slide,
  });

  useEffect(() => {
    if (isThumbnail) return;
    const prev = lastSlideRef.current;
    if (prev.index !== slide.index || prev.replay !== replayKey) {
      setPrevSlide(prev.index !== slide.index ? prev.slide : null);
      setTransitionId((id) => id + 1);
      lastSlideRef.current = { index: slide.index, replay: replayKey, slide };
    } else {
      lastSlideRef.current.slide = slide;
    }
  }, [slide, replayKey, isThumbnail]);

  useEffect(() => {
    if (!prevSlide) return;
    const durMs = Math.min(Math.max(slide.transition.durationMs, 350), 2400);
    const timer = setTimeout(() => setPrevSlide(null), durMs + 100);
    return () => clearTimeout(timer);
  }, [prevSlide, slide.transition.durationMs]);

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

  if (isThumbnail) {
    return (
      <div
        ref={containerRef}
        className={`relative w-full h-full flex items-center justify-center overflow-hidden ${className}`}
      >
        <div
          style={{
            width: `${size.width}px`,
            height: `${size.height}px`,
            transform: `scale(${scale})`,
            transformOrigin: 'center center',
          }}
        >
          <StaticSlideCanvas
            slide={slide}
            size={size}
            currentStep={currentStep}
            isThumbnail
            isPlaying={false}
          />
        </div>
      </div>
    );
  }

  const trans: SlideTransitionInfo = slide.transition;
  const raw = trans.rawType;
  const dur = Math.min(Math.max(trans.durationMs / 1000, 0.35), 2.4);
  const ease = [0.22, 1, 0.36, 1] as const;

  // Determine outgoing-on-top transitions vs incoming-on-top transitions
  const isCurtains = raw === 'curtains';
  const isFallOver = raw === 'fallOver';
  const isFlyAway = raw === 'airplane' || raw === 'origami';
  const isPanSlide =
    raw === 'pan' || raw === 'push' || raw === 'pull' || raw === 'cover' || raw === 'uncover';

  const panIn = getDirectionalOffset(trans.direction, direction);
  const panOut = invertOffset(panIn);

  return (
    <div
      ref={containerRef}
      style={{ perspective: '1400px' }}
      className={`relative w-full h-full flex items-center justify-center overflow-hidden ${className}`}
    >
      <div
        className="relative shadow-2xl overflow-hidden bg-black"
        style={{
          width: `${size.width}px`,
          height: `${size.height}px`,
          transform: `scale(${scale})`,
          transformOrigin: 'center center',
        }}
      >
        {/* Outgoing Layer (underneath for incoming-on-top, or on top for curtains/fallOver/airplane) */}
        {prevSlide && !isCurtains && !isFallOver && !isFlyAway && (
          <motion.div
            key={`out-${transitionId}`}
            className="absolute inset-0 z-10 pointer-events-none"
            initial={{ x: 0, y: 0, opacity: 1, rotateY: 0, scale: 1 }}
            animate={
              isPanSlide
                ? { x: panOut.x, y: panOut.y }
                : raw === 'prism'
                  ? { rotateY: direction >= 0 ? -90 : 90, opacity: 0.2 }
                  : { opacity: 1 }
            }
            transition={{ duration: dur, ease }}
          >
            <StaticSlideCanvas
              slide={prevSlide}
              size={size}
              currentStep={prevSlide.maxAnimationStep}
              isThumbnail
            />
          </motion.div>
        )}

        {/* Incoming Active Slide */}
        <motion.div
          key={`in-${slide.index}-${transitionId}`}
          className={`absolute inset-0 ${isCurtains || isFallOver || isFlyAway ? 'z-10' : 'z-20'}`}
          initial={
            transitionId === 0 && !isCurtains
              ? false
              : isCurtains || isFallOver || isFlyAway
                ? { opacity: 1, scale: 1 }
                : isPanSlide
                  ? { x: panIn.x, y: panIn.y }
                  : raw === 'circle'
                    ? { clipPath: 'circle(0% at 50% 50%)', opacity: 1 }
                    : raw === 'blinds' || raw === 'checker'
                      ? { clipPath: 'inset(0% 100% 0% 0%)', opacity: 0.8 }
                      : raw === 'wipe' || raw === 'split'
                        ? { clipPath: 'inset(0% 100% 0% 0%)' }
                        : raw === 'prism'
                          ? { rotateY: direction >= 0 ? 75 : -75, opacity: 0.2 }
                          : raw === 'zoom' || raw === 'diamond'
                            ? { scale: 0.84, opacity: 0 }
                            : raw === 'none'
                              ? { opacity: 1 }
                              : { opacity: 0 }
          }
          animate={{
            x: 0,
            y: 0,
            opacity: 1,
            scale: 1,
            rotateY: 0,
            clipPath:
              raw === 'circle'
                ? 'circle(100% at 50% 50%)'
                : 'inset(0% 0% 0% 0%)',
          }}
          transition={{ duration: raw === 'none' ? 0.01 : dur, ease }}
        >
          <StaticSlideCanvas
            slide={slide}
            size={size}
            currentStep={currentStep}
            isPlaying={isPlaying}
          />
        </motion.div>

        {/* Curtains Split Overlay (Reveals incoming slide underneath) */}
        {isCurtains && (
          <>
            <motion.div
              key={`curtain-l-${transitionId}`}
              className="absolute inset-0 z-30 pointer-events-none overflow-hidden"
              style={{
                clipPath: 'inset(0 50% 0 0)',
                transformOrigin: 'left center',
              }}
              initial={{ x: 0, scaleX: 1, opacity: 1 }}
              animate={{ x: '-52%', scaleX: 0.35, opacity: 0 }}
              transition={{ duration: dur, ease }}
            >
              {prevSlide ? (
                <StaticSlideCanvas slide={prevSlide} size={size} currentStep={prevSlide.maxAnimationStep} isThumbnail />
              ) : (
                <div className="w-full h-full bg-gradient-to-r from-[#2b0909] via-[#5c1212] to-[#3a0b0b]" />
              )}
            </motion.div>
            <motion.div
              key={`curtain-r-${transitionId}`}
              className="absolute inset-0 z-30 pointer-events-none overflow-hidden"
              style={{
                clipPath: 'inset(0 0 0 50%)',
                transformOrigin: 'right center',
              }}
              initial={{ x: 0, scaleX: 1, opacity: 1 }}
              animate={{ x: '52%', scaleX: 0.35, opacity: 0 }}
              transition={{ duration: dur, ease }}
            >
              {prevSlide ? (
                <StaticSlideCanvas slide={prevSlide} size={size} currentStep={prevSlide.maxAnimationStep} isThumbnail />
              ) : (
                <div className="w-full h-full bg-gradient-to-l from-[#2b0909] via-[#5c1212] to-[#3a0b0b]" />
              )}
            </motion.div>
          </>
        )}

        {/* Fall Over Overlay */}
        {isFallOver && prevSlide && (
          <motion.div
            key={`fall-${transitionId}`}
            className="absolute inset-0 z-30 pointer-events-none"
            style={{ transformOrigin: '50% 100%' }}
            initial={{ rotateX: 0, opacity: 1 }}
            animate={{ rotateX: 88, opacity: 0 }}
            transition={{ duration: dur, ease: [0.4, 0, 0.8, 0.6] }}
          >
            <StaticSlideCanvas
              slide={prevSlide}
              size={size}
              currentStep={prevSlide.maxAnimationStep}
              isThumbnail
            />
          </motion.div>
        )}

        {/* Airplane / Origami Fly-Away Overlay */}
        {isFlyAway && prevSlide && (
          <motion.div
            key={`fly-${transitionId}`}
            className="absolute inset-0 z-30 pointer-events-none"
            initial={{ x: 0, y: 0, scale: 1, rotate: 0, skewY: 0, opacity: 1 }}
            animate={{
              x: '115%',
              y: '-55%',
              scale: 0.25,
              rotate: -18,
              skewY: -12,
              opacity: 0,
            }}
            transition={{ duration: dur, ease }}
          >
            <StaticSlideCanvas
              slide={prevSlide}
              size={size}
              currentStep={prevSlide.maxAnimationStep}
              isThumbnail
            />
          </motion.div>
        )}
      </div>
    </div>
  );
};
