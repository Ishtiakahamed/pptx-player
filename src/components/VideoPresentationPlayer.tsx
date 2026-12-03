'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ExternalLink,
  LogOut,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Smartphone,
  Volume2,
  VolumeX,
} from 'lucide-react';

export interface VideoSource {
  kind: 'gdrive' | 'native';
  title: string;
  src: string;
  externalUrl?: string;
}

interface VideoPresentationPlayerProps {
  video: VideoSource;
  onExit?: () => void;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const VideoPresentationPlayer: React.FC<VideoPresentationPlayerProps> = ({
  video,
  onExit,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const [hasStarted, setHasStarted] = useState(false);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [isImmersive, setIsImmersive] = useState(false);
  const [isPortrait, setIsPortrait] = useState(false);
  const [isFrameLoaded, setIsFrameLoaded] = useState(false);
  const [boxSize, setBoxSize] = useState<{
    width: number;
    height: number;
    rotateLandscape: boolean;
  } | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);

  const isFullscreenActive = isNativeFullscreen || isImmersive;

  // Measure stage with ResizeObserver so video fits cleanly in portrait & landscape
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const updateLayout = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const portrait = window.innerHeight > window.innerWidth;
      setIsPortrait(portrait);

      // If user pressed Fullscreen and device stayed in portrait (e.g. iOS),
      // rotate the 16:9 stage 90deg so it fills the full vertical phone screen.
      if (isFullscreenActive && portrait) {
        const longSide = rect.height;
        const shortSide = rect.width;
        const fitW = Math.min(longSide, (shortSide * 16) / 9);
        const fitH = (fitW * 9) / 16;
        setBoxSize({
          width: Math.floor(fitW),
          height: Math.floor(fitH),
          rotateLandscape: true,
        });
        return;
      }

      const pad = isFullscreenActive ? 0 : window.innerWidth < 640 ? 8 : 24;
      const availW = Math.max(rect.width - pad, 160);
      const availH = Math.max(rect.height - pad, 90);

      // In mobile portrait (non-fullscreen) for Drive iframe, give extra vertical room
      // so Drive's top/bottom bars don't squeeze the 16:9 video frame.
      const targetRatio =
        !isFullscreenActive && portrait && video.kind === 'gdrive' ? 16 / 10.5 : 16 / 9;

      const fitW = Math.min(availW, availH * targetRatio);
      const fitH = fitW / targetRatio;

      setBoxSize({
        width: Math.floor(fitW),
        height: Math.floor(fitH),
        rotateLandscape: false,
      });
    };

    updateLayout();
    const observer = new ResizeObserver(updateLayout);
    observer.observe(el);
    window.addEventListener('orientationchange', updateLayout);
    window.addEventListener('resize', updateLayout);
    return () => {
      observer.disconnect();
      window.removeEventListener('orientationchange', updateLayout);
      window.removeEventListener('resize', updateLayout);
    };
  }, [isFullscreenActive, video.kind]);

  const toggleFullscreen = useCallback(async () => {
    const container = containerRef.current as (HTMLDivElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    }) | null;
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };

    const currentlyNativeFs = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);

    if (currentlyNativeFs || isImmersive) {
      setIsImmersive(false);
      try {
        if (doc.fullscreenElement) {
          await doc.exitFullscreen();
        } else if (doc.webkitFullscreenElement && doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
      } catch {
        // Ignore
      }
      try {
        screen.orientation?.unlock?.();
      } catch {
        // Ignore
      }
      return;
    }

    // Native video element fullscreen if using native <video>
    if (video.kind === 'native') {
      const vid = videoRef.current as (HTMLVideoElement & {
        webkitRequestFullscreen?: () => Promise<void> | void;
        webkitEnterFullscreen?: () => void;
      }) | null;
      try {
        if (vid?.requestFullscreen) {
          await vid.requestFullscreen();
        } else if (vid?.webkitRequestFullscreen) {
          await vid.webkitRequestFullscreen();
        } else if (vid?.webkitEnterFullscreen) {
          vid.webkitEnterFullscreen();
          return;
        } else {
          setIsImmersive(true);
          return;
        }
      } catch {
        setIsImmersive(true);
        return;
      }
    } else {
      // Request native fullscreen on outer container (hides Chrome address bar on Android)
      // and lock landscape orientation if supported; fall back to immersive CSS mode on iOS.
      try {
        if (container?.requestFullscreen) {
          await container.requestFullscreen();
        } else if (container?.webkitRequestFullscreen) {
          await container.webkitRequestFullscreen();
        } else {
          setIsImmersive(true);
          return;
        }
      } catch {
        setIsImmersive(true);
        return;
      }
    }

    try {
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (type: string) => Promise<void>;
      };
      if (orientation?.lock) {
        await orientation.lock('landscape');
      }
    } catch {
      // Orientation lock unsupported (e.g. desktop or iOS); layout handles portrait gracefully
    }
  }, [isImmersive, video.kind]);

  useEffect(() => {
    const doc = document as Document & { webkitFullscreenElement?: Element | null };
    const onFs = () => {
      const fs = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
      setIsNativeFullscreen(fs);
      if (!fs) {
        try {
          screen.orientation?.unlock?.();
        } catch {
          // Ignore
        }
      }
    };
    document.addEventListener('fullscreenchange', onFs);
    document.addEventListener('webkitfullscreenchange', onFs);
    return () => {
      document.removeEventListener('fullscreenchange', onFs);
      document.removeEventListener('webkitfullscreenchange', onFs);
    };
  }, []);

  const togglePlay = useCallback(() => {
    const el = videoRef.current;
    if (!el) return;
    if (el.paused) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, []);

  const seekBy = useCallback((deltaSec: number) => {
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = Math.max(0, Math.min(el.duration || 0, el.currentTime + deltaSec));
  }, []);

  const handleStartPresentation = useCallback(() => {
    setHasStarted(true);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFullscreen();
      } else if (e.key === 'Escape' && isImmersive) {
        setIsImmersive(false);
      } else if (!hasStarted && (e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        handleStartPresentation();
      } else if (video.kind === 'native' && hasStarted) {
        if (e.key === ' ') {
          e.preventDefault();
          togglePlay();
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          seekBy(5);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          seekBy(-5);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    toggleFullscreen,
    togglePlay,
    seekBy,
    video.kind,
    hasStarted,
    handleStartPresentation,
    isImmersive,
  ]);

  const progressPct = duration > 0 ? (currentTime / duration) * 100 : 0;
  const gdrivePlaySrc =
    video.kind === 'gdrive'
      ? `${video.src}${video.src.includes('?') ? '&' : '?'}autoplay=1`
      : video.src;

  return (
    <div
      ref={containerRef}
      className={`${
        isFullscreenActive
          ? 'fixed inset-0 z-50 h-dvh w-screen bg-black'
          : 'h-dvh w-screen bg-[#121214]'
      } text-white flex flex-col overflow-hidden select-none`}
    >
      {/* Top Bar (hidden during fullscreen) */}
      {!isFullscreenActive && (
        <header className="h-11 sm:h-12 px-3 sm:px-4 border-b border-white/10 bg-[#18181B]/95 backdrop-blur-md flex items-center justify-between shrink-0 z-20">
          <div className="flex items-center gap-2.5 min-w-0">
            {onExit && (
              <button
                onClick={onExit}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-neutral-300 hover:text-white hover:bg-white/10 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5 text-[#F09B68]" />
                <span>Exit</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {video.externalUrl && (
              <a
                href={video.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs border border-white/10 bg-white/[0.04] hover:bg-white/10 text-neutral-200 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#F09B68]" />
                <span className="hidden sm:inline">Open in Drive</span>
              </a>
            )}
            <button
              onClick={toggleFullscreen}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs border border-white/10 bg-white/[0.04] hover:bg-white/10 text-neutral-200 transition-colors"
              title="Toggle Fullscreen (F)"
              aria-label="Toggle fullscreen"
            >
              <Maximize2 className="w-3.5 h-3.5 text-[#F09B68]" />
              <span className="hidden sm:inline">Fullscreen</span>
            </button>
          </div>
        </header>
      )}

      {/* Floating Exit Fullscreen Pill */}
      {isFullscreenActive && (
        <button
          onClick={toggleFullscreen}
          className="fixed top-3 right-3 z-50 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/80 border border-white/25 text-xs font-medium text-white backdrop-blur-md hover:bg-black transition-colors shadow-lg"
          aria-label="Exit fullscreen"
        >
          <Minimize2 className="w-3.5 h-3.5 text-[#F09B68]" />
          <span>Exit</span>
        </button>
      )}

      {/* Main Stage */}
      <main
        ref={stageRef}
        className={`flex-1 min-h-0 w-full flex flex-col items-center justify-center overflow-hidden ${
          isFullscreenActive ? 'bg-black p-0' : 'bg-[#121214] p-1 sm:p-3'
        }`}
      >
        <div
          className={`relative overflow-hidden shrink-0 ${
            isFullscreenActive
              ? 'bg-black rounded-none border-0'
              : 'rounded-xl border border-white/10 bg-[#161619] shadow-2xl'
          }`}
          style={
            boxSize
              ? {
                  width: `${boxSize.width}px`,
                  height: `${boxSize.height}px`,
                  transform: boxSize.rotateLandscape ? 'rotate(90deg)' : undefined,
                  transformOrigin: 'center center',
                }
              : {
                  width: isFullscreenActive
                    ? 'min(100%, calc(100dvh * 16 / 9))'
                    : 'min(100%, calc((100dvh - 64px) * 16 / 9))',
                  aspectRatio: '16 / 9',
                }
          }
        >
          {!hasStarted ? (
            <button
              type="button"
              onClick={handleStartPresentation}
              className="group absolute inset-0 w-full h-full flex flex-col items-center justify-center p-6 text-center cursor-pointer bg-[#161619] overflow-hidden"
            >
              <div
                className="pointer-events-none absolute inset-0 opacity-25 group-hover:opacity-40 transition-opacity duration-300"
                style={{
                  background:
                    'radial-gradient(circle at center, rgba(240,155,104,0.35) 0%, transparent 65%)',
                }}
              />

              <div className="relative z-10 flex flex-col items-center gap-4">
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#F09B68] text-[#121214] flex items-center justify-center shadow-lg shadow-[#F09B68]/25 group-hover:scale-105 transition-transform">
                  <Play className="w-7 h-7 sm:w-8 sm:h-8 fill-[#121214] ml-0.5" />
                </div>

                <span className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/[0.08] border border-white/15 text-xs sm:text-sm font-medium text-white group-hover:bg-[#F09B68] group-hover:text-[#121214] group-hover:border-[#F09B68] transition-colors">
                  Tap to Play Video
                </span>
              </div>
            </button>
          ) : video.kind === 'gdrive' ? (
            <>
              {!isFrameLoaded && (
                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#161619] text-neutral-300">
                  <div className="w-8 h-8 rounded-full border-2 border-white/15 border-t-[#F09B68] animate-spin" />
                  <span className="text-xs text-neutral-400">
                    Loading video player...
                  </span>
                </div>
              )}
              <iframe
                src={gdrivePlaySrc}
                title={video.title || 'Presentation Video'}
                onLoad={() => setIsFrameLoaded(true)}
                className="w-full h-full border-0"
                allow="autoplay; fullscreen; encrypted-media"
                allowFullScreen
              />
            </>
          ) : (
            <video
              ref={videoRef}
              src={video.src}
              playsInline
              autoPlay
              onClick={togglePlay}
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
              onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
              className="w-full h-full object-contain bg-black cursor-pointer"
            />
          )}
        </div>

        {/* Extra mobile portrait helper bar (hidden in landscape, desktop, and fullscreen) */}
        {isPortrait && !isFullscreenActive && (
          <div className="mt-4 px-4 flex flex-col items-center gap-2.5 text-center sm:hidden">
            <div className="flex items-center gap-1.5 text-xs text-neutral-400">
              <Smartphone className="w-3.5 h-3.5 text-[#F09B68] rotate-90" />
              <span>Rotate phone for landscape or tap Fullscreen</span>
            </div>
            <div className="flex items-center gap-2">
              {!hasStarted && (
                <button
                  onClick={handleStartPresentation}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F09B68] text-[#121214] text-xs font-semibold"
                >
                  <Play className="w-3.5 h-3.5 fill-[#121214]" />
                  <span>Play</span>
                </button>
              )}
              <button
                onClick={toggleFullscreen}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-white/15 bg-white/[0.05] text-xs font-medium text-white"
              >
                <Maximize2 className="w-3.5 h-3.5 text-[#F09B68]" />
                <span>Fullscreen</span>
              </button>
              {video.externalUrl && (
                <a
                  href={video.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-white/15 bg-white/[0.05] text-xs font-medium text-white"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-[#F09B68]" />
                  <span>Drive App</span>
                </a>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Bottom Controls for Native Video */}
      {video.kind === 'native' && hasStarted && !isFullscreenActive && (
        <footer className="border-t border-white/10 bg-[#18181B]/95 backdrop-blur-md shrink-0 z-20">
          <div
            className="w-full h-1.5 bg-white/10 cursor-pointer"
            onClick={(e) => {
              const el = videoRef.current;
              if (!el || !duration) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
              el.currentTime = ratio * duration;
            }}
          >
            <div
              className="h-full bg-[#F09B68] transition-all duration-100"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="h-12 px-4 flex items-center justify-between gap-4 text-xs">
            <div className="tabular-nums text-neutral-300">
              {formatTime(currentTime)} <span className="text-neutral-500">/ {formatTime(duration)}</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  if (videoRef.current) videoRef.current.currentTime = 0;
                }}
                className="p-2 rounded-lg text-neutral-300 hover:text-white hover:bg-white/10 transition-colors"
                title="Restart video"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                onClick={togglePlay}
                className="px-3.5 py-1.5 rounded-lg bg-[#F09B68] text-[#121214] font-semibold inline-flex items-center gap-1.5 hover:bg-[#f3aa7e] transition-colors"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isPlaying ? 'Pause' : 'Play'}</span>
              </button>
              <button
                onClick={() => {
                  const el = videoRef.current;
                  if (!el) return;
                  el.muted = !el.muted;
                  setIsMuted(el.muted);
                }}
                className="p-2 rounded-lg text-neutral-300 hover:text-white hover:bg-white/10 transition-colors"
                title="Toggle Mute"
              >
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>

            <button
              onClick={() => {
                const speeds = [1, 1.25, 1.5, 0.75];
                const next = speeds[(speeds.indexOf(playbackRate) + 1) % speeds.length];
                setPlaybackRate(next);
                if (videoRef.current) videoRef.current.playbackRate = next;
              }}
              className="px-2.5 py-1 rounded-md border border-white/10 bg-white/[0.04] hover:bg-white/10 text-neutral-200 tabular-nums"
              title="Playback speed"
            >
              {playbackRate}x
            </button>
          </div>
        </footer>
      )}
    </div>
  );
};
