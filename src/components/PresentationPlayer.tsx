'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  FileWarning,
  Grid,
  LogOut,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import type { ParsedPresentation } from '@/types/presentation';
import { SlideRenderer } from './renderer/SlideRenderer';
import { CompatibilityModal } from './CompatibilityModal';

interface PresentationPlayerProps {
  presentation: ParsedPresentation;
  onExit: () => void;
}

export const PresentationPlayer: React.FC<PresentationPlayerProps> = ({
  presentation,
  onExit,
}) => {
  const [slideIndex, setSlideIndex] = useState(0);
  const [currentStep, setCurrentStep] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showOverview, setShowOverview] = useState(false);
  const [showAnimations, setShowAnimations] = useState(false);
  const [replayKey, setReplayKey] = useState(0);
  const [showCompatibility, setShowCompatibility] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);

  const playerRef = useRef<HTMLDivElement>(null);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentSlide = presentation.slides[slideIndex];
  const totalSlides = presentation.slideCount;

  const goToSlide = useCallback(
    (targetIdx: number, step = 0, dir?: 1 | -1) => {
      const clamped = Math.max(0, Math.min(totalSlides - 1, targetIdx));
      setDirection(dir ?? (clamped >= slideIndex ? 1 : -1));
      setSlideIndex(clamped);
      setCurrentStep(step);
    },
    [slideIndex, totalSlides]
  );

  const handleNext = useCallback(() => {
    if (!currentSlide) return;
    if (currentStep < currentSlide.maxAnimationStep) {
      setCurrentStep((s) => s + 1);
    } else if (slideIndex < totalSlides - 1) {
      goToSlide(slideIndex + 1, 0, 1);
    } else {
      setIsPlaying(false);
    }
  }, [currentSlide, currentStep, slideIndex, totalSlides, goToSlide]);

  const handlePrev = useCallback(() => {
    if (currentStep > 0) {
      setCurrentStep((s) => s - 1);
    } else if (slideIndex > 0) {
      const prevSlide = presentation.slides[slideIndex - 1];
      goToSlide(slideIndex - 1, prevSlide?.maxAnimationStep ?? 0, -1);
    }
  }, [currentStep, slideIndex, presentation.slides, goToSlide]);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await playerRef.current?.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen API may be blocked by browser policy
    }
  }, []);

  // Sync fullscreen state
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Auto-hide controls in fullscreen after 3s idle
  const bumpControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    if (isFullscreen) {
      hideTimerRef.current = setTimeout(() => {
        setControlsVisible(false);
      }, 3000);
    }
  }, [isFullscreen]);

  useEffect(() => {
    bumpControls();
    return () => {
      if (hideTimerRef.current) clearTimeout(hideTimerRef.current);
    };
  }, [isFullscreen, bumpControls]);

  // Auto-play timer
  useEffect(() => {
    if (!isPlaying) return;
    const delay = currentSlide.maxAnimationStep > currentStep ? 1800 : 3500;
    const timer = setTimeout(() => {
      handleNext();
    }, delay);
    return () => clearTimeout(timer);
  }, [isPlaying, slideIndex, currentStep, currentSlide, handleNext]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showCompatibility) {
        if (e.key === 'Escape') setShowCompatibility(false);
        return;
      }
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        handleNext();
        bumpControls();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
        bumpControls();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.key === 'Home') {
        e.preventDefault();
        goToSlide(0, 0, -1);
        bumpControls();
      } else if (e.key === 'End') {
        e.preventDefault();
        goToSlide(totalSlides - 1, 0, 1);
        bumpControls();
      } else if (e.key === 'Escape' && showOverview) {
        setShowOverview(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleNext,
    handlePrev,
    toggleFullscreen,
    goToSlide,
    totalSlides,
    showCompatibility,
    showOverview,
    bumpControls,
  ]);

  const progressPercent = totalSlides > 1 ? ((slideIndex + 1) / totalSlides) * 100 : 100;
  const issueCount = presentation.compatibility.issues.filter(
    (i) => i.severity !== 'info'
  ).length;

  return (
    <div
      ref={playerRef}
      onMouseMove={bumpControls}
      className="h-screen w-screen bg-[#121214] text-white flex flex-col overflow-hidden select-none relative"
    >
      {/* Top Bar */}
      <motion.header
        initial={false}
        animate={{ opacity: controlsVisible ? 1 : 0, y: controlsVisible ? 0 : -12 }}
        transition={{ duration: 0.2 }}
        className={`h-12 px-4 border-b border-white/10 bg-[#18181B]/90 backdrop-blur-md flex items-center justify-between z-30 shrink-0 ${
          isFullscreen ? 'absolute top-0 left-0 right-0' : ''
        } ${!controlsVisible ? 'pointer-events-none' : ''}`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={onExit}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-neutral-300 hover:text-white hover:bg-white/10 transition-colors"
            title="Exit presentation"
          >
            <LogOut className="w-3.5 h-3.5 text-[#F09B68]" />
            <span className="hidden sm:inline">Exit</span>
          </button>

          <div className="h-4 w-px bg-white/10" />

          <span className="text-xs sm:text-sm font-medium text-neutral-200 truncate max-w-[200px] sm:max-w-md">
            {presentation.fileName}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {currentSlide.transition.rawType !== 'none' && (
            <span
              className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.04] border border-white/10 text-[11px] text-neutral-300"
              title={currentSlide.transition.note || 'Native 2D transition'}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[#F09B68]" />
              {currentSlide.transition.rawType}
              {currentSlide.transition.isFallback ? ' (fallback)' : ''}
            </span>
          )}

          <button
            onClick={() => {
              setCurrentStep(0);
              setReplayKey((k) => k + 1);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs border border-white/10 bg-white/[0.04] hover:bg-white/10 text-neutral-200 transition-colors"
            title="Replay current slide transition & animations"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#F09B68]" />
            <span className="hidden sm:inline">Replay</span>
          </button>

          <button
            onClick={() => setShowAnimations((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs border transition-colors ${
              showAnimations
                ? 'border-[#F09B68]/50 bg-[#F09B68]/15 text-[#F09B68]'
                : 'border-white/10 bg-white/[0.04] hover:bg-white/10 text-neutral-200'
            }`}
            title="Animation & transition inspector"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Animations</span>
          </button>

          <button
            onClick={() => setShowCompatibility(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs border border-white/10 bg-white/[0.04] hover:bg-white/10 text-neutral-200 transition-colors"
            title="View Compatibility Report"
          >
            <FileWarning className="w-3.5 h-3.5 text-[#F09B68]" />
            <span className="hidden sm:inline">Compatibility</span>
            {issueCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-[#F09B68]/20 text-[#F09B68] text-[10px] font-semibold">
                {issueCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setShowOverview((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs border transition-colors ${
              showOverview
                ? 'border-[#F09B68]/50 bg-[#F09B68]/15 text-[#F09B68]'
                : 'border-white/10 bg-white/[0.04] hover:bg-white/10 text-neutral-200'
            }`}
            title="Slide overview"
          >
            <Grid className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Slides</span>
          </button>
        </div>
      </motion.header>

      {/* Main Content Area */}
      <div className="flex-1 flex min-h-0 relative">
        {/* Lazy-rendered Thumbnail Sidebar */}
        <AnimatePresence>
          {showOverview && (
            <motion.aside
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 224, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="h-full border-r border-white/10 bg-[#161619] overflow-y-auto shrink-0 z-20"
            >
              <div className="p-3 space-y-2.5 w-56">
                {presentation.slides.map((s, idx) => {
                  const active = idx === slideIndex;
                  return (
                    <button
                      key={s.index}
                      onClick={() => goToSlide(idx, 0)}
                      className={`w-full text-left group rounded-xl p-1.5 border transition-all ${
                        active
                          ? 'border-[#F09B68] bg-[#F09B68]/10'
                          : 'border-white/10 bg-white/[0.02] hover:border-white/25'
                      }`}
                    >
                      <div className="w-full aspect-video rounded-lg overflow-hidden bg-black/40 relative">
                        <SlideRenderer
                          slide={s}
                          size={presentation.size}
                          currentStep={s.maxAnimationStep}
                          isThumbnail
                        />
                      </div>
                      <div className="mt-1.5 px-1 flex items-center justify-between text-[11px]">
                        <span className={active ? 'text-[#F09B68] font-semibold' : 'text-neutral-400'}>
                          Slide {s.slideNumber}
                        </span>
                        {s.maxAnimationStep > 0 && (
                          <span className="text-[10px] text-neutral-500">
                            {s.maxAnimationStep} step{s.maxAnimationStep > 1 ? 's' : ''}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </motion.aside>
          )}
        </AnimatePresence>

        {/* Slide Stage */}
        <main
          className="flex-1 min-w-0 min-h-0 p-3 sm:p-5 flex items-center justify-center relative"
          onClick={(e) => {
            // Advance on stage click unless clicking interactive media
            const target = e.target as HTMLElement;
            if (target.closest('video, audio, button, a')) return;
            handleNext();
          }}
        >
          <SlideRenderer
            slide={currentSlide}
            size={presentation.size}
            currentStep={currentStep}
            direction={direction}
            replayKey={replayKey}
            isPlaying={isPlaying}
          />
        </main>

        {/* Animation & Transition Inspector Sidebar */}
        <AnimatePresence>
          {showAnimations && (
            <motion.aside
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 272, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="h-full border-l border-white/10 bg-[#161619] overflow-y-auto shrink-0 z-20"
            >
              <div className="p-4 w-[272px] space-y-4">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400 mb-2">
                    Slide {currentSlide.slideNumber} Transition
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-white capitalize">
                        {currentSlide.transition.rawType}
                      </span>
                      <span className="text-neutral-400 tabular-nums">
                        {currentSlide.transition.durationMs}ms
                      </span>
                    </div>
                    {currentSlide.transition.note && (
                      <p className="text-[11px] text-amber-300/90 mt-1.5 leading-relaxed">
                        {currentSlide.transition.note}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400 mb-2">
                    Animations ({currentSlide.animations.length})
                  </div>
                  {currentSlide.animations.length === 0 ? (
                    <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 text-xs text-neutral-400">
                      No shape animations in this slide&apos;s <code className="text-neutral-300">p:timing</code> XML.
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {currentSlide.animations.map((anim, i) => {
                        const active = currentStep === anim.stepIndex;
                        return (
                          <button
                            key={anim.id}
                            onClick={() => setCurrentStep(anim.stepIndex)}
                            className={`w-full text-left rounded-xl border p-2.5 text-xs transition-colors ${
                              active
                                ? 'border-[#F09B68] bg-[#F09B68]/15'
                                : 'border-white/10 bg-white/[0.02] hover:border-white/25'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-medium text-white">
                                #{i + 1} · {anim.effect}
                              </span>
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/10 text-neutral-300">
                                Step {anim.stepIndex}
                              </span>
                            </div>
                            <div className="text-[11px] text-neutral-400 mt-1 flex items-center justify-between">
                              <span>
                                Shape #{anim.targetSpid} · {anim.trigger}
                              </span>
                              <span className="tabular-nums">{anim.durationMs}ms</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Controls Bar */}
      <motion.footer
        initial={false}
        animate={{ opacity: controlsVisible ? 1 : 0, y: controlsVisible ? 0 : 16 }}
        transition={{ duration: 0.2 }}
        className={`border-t border-white/10 bg-[#18181B]/95 backdrop-blur-md z-30 shrink-0 ${
          isFullscreen ? 'absolute bottom-0 left-0 right-0' : ''
        } ${!controlsVisible ? 'pointer-events-none' : ''}`}
      >
        {/* Interactive Progress Bar */}
        <div
          className="w-full h-1.5 bg-white/10 cursor-pointer relative group"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
            const target = Math.min(totalSlides - 1, Math.floor(ratio * totalSlides));
            goToSlide(target, 0);
          }}
          title="Jump to slide"
        >
          <div
            className="h-full bg-[#F09B68] transition-all duration-200"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <div className="h-12 px-4 flex items-center justify-between gap-4">
          {/* Left: Slide counter & step indicator */}
          <div className="flex items-center gap-3 text-xs tabular-nums">
            <span className="font-medium text-white">
              {slideIndex + 1} <span className="text-neutral-500">/ {totalSlides}</span>
            </span>
            {currentSlide.maxAnimationStep > 0 && (
              <span className="px-2 py-0.5 rounded bg-[#F09B68]/15 text-[#F09B68] text-[11px] font-medium">
                Step {currentStep}/{currentSlide.maxAnimationStep}
              </span>
            )}
          </div>

          {/* Center: Transport controls */}
          <div className="flex items-center gap-1.5">
            <button
              onClick={handlePrev}
              disabled={slideIndex === 0 && currentStep === 0}
              className="p-2 rounded-lg text-neutral-300 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none transition-colors"
              title="Previous (Left Arrow)"
              aria-label="Previous slide or step"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <button
              onClick={() => setIsPlaying((p) => !p)}
              className={`px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 text-xs font-medium transition-colors ${
                isPlaying
                  ? 'bg-[#F09B68] text-[#121214]'
                  : 'bg-white/[0.07] text-white hover:bg-white/15'
              }`}
              title={isPlaying ? 'Pause autoplay' : 'Play sequence'}
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{isPlaying ? 'Pause' : 'Play'}</span>
            </button>

            <button
              onClick={handleNext}
              disabled={
                slideIndex === totalSlides - 1 &&
                currentStep >= currentSlide.maxAnimationStep
              }
              className="p-2 rounded-lg text-neutral-300 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:pointer-events-none transition-colors"
              title="Next (Right Arrow / Space)"
              aria-label="Next slide or step"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Right: Fullscreen */}
          <div className="flex items-center gap-2">
            <button
              onClick={toggleFullscreen}
              className="p-2 rounded-lg text-neutral-300 hover:text-white hover:bg-white/10 transition-colors"
              title="Toggle Fullscreen (F)"
              aria-label="Toggle fullscreen"
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4 text-[#F09B68]" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </motion.footer>

      {/* Compatibility Modal */}
      <CompatibilityModal
        isOpen={showCompatibility}
        onClose={() => setShowCompatibility(false)}
        fileName={presentation.fileName}
        report={presentation.compatibility}
      />
    </div>
  );
};
