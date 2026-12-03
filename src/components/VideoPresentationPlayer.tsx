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

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPortrait, setIsPortrait] = useState(false);
  const [isFrameLoaded, setIsFrameLoaded] = useState(false);
  const [boxSize, setBoxSize] = useState<{ width: number; height: number } | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);

  // Measure stage with ResizeObserver so 16:9 fits perfectly in portrait & landscape
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const updateLayout = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const portrait = window.innerHeight > window.innerWidth;
      setIsPortrait(portrait);

      const pad = window.innerWidth < 640 ? 8 : 24;
      const availW = Math.max(rect.width - pad, 160);
      const availH = Math.max(rect.height - pad, 90);
      const fitW = Math.min(availW, (availH * 16) / 9);
      const fitH = (fitW * 9) / 16;

      setBoxSize({
        width: Math.floor(fitW),
        height: Math.floor(fitH),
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
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await containerRef.current?.requestFullscreen();
        // On supported mobile browsers (e.g. Android Chrome), try rotating to landscape
        const orientation = screen.orientation as ScreenOrientation & {
          lock?: (type: string) => Promise<void>;
        };
        if (orientation?.lock) {
          orientation.lock('landscape').catch(() => {});
        }
      } else {
        await document.exitFullscreen();
        if (screen.orientation?.unlock) {
          screen.orientation.unlock();
        }
      }
    } catch {
      // iOS Safari or browser policy may restrict fullscreen API on non-video elements
    }
  }, []);

  useEffect(() => {
    const onFs = () => {
      const fs = Boolean(document.fullscreenElement);
      setIsFullscreen(fs);
      if (!fs && screen.orientation?.unlock) {
        try {
          screen.orientation.unlock();
        } catch {
          // Ignore
        }
      }
    };
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFullscreen();
      } else if (video.kind === 'native') {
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
  }, [toggleFullscreen, togglePlay, seekBy, video.kind]);

  const progressPct = duration > 0 ? (currentTime / duration) * 100 : 0;

  return (
    <div
      ref={containerRef}
      className="h-dvh w-screen bg-[#121214] text-white flex flex-col overflow-hidden select-none"
    >
      {/* Minimal Top Bar (compact in mobile landscape so video gets max height) */}
      <header className="h-11 sm:h-12 px-3 sm:px-4 border-b border-white/10 bg-[#18181B]/95 backdrop-blur-md flex items-center justify-between shrink-0 z-20">
        <div className="flex items-center gap-2.5 min-w-0">
          {onExit && (
            <>
              <button
                onClick={onExit}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-neutral-300 hover:text-white hover:bg-white/10 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5 text-[#F09B68]" />
                <span>Exit</span>
              </button>
              <div className="h-4 w-px bg-white/10" />
            </>
          )}
          <span className="w-2 h-2 rounded-full bg-[#F09B68] shrink-0" />
          <span className="text-xs sm:text-sm font-medium text-neutral-100 truncate">
            {video.title}
          </span>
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
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5 text-[#F09B68]" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 text-[#F09B68]" />
            )}
            <span className="hidden sm:inline">
              {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            </span>
          </button>
        </div>
      </header>

      {/* Main Stage (works seamlessly in both Phone Portrait & Phone Landscape) */}
      <main
        ref={stageRef}
        className="flex-1 min-h-0 w-full flex flex-col items-center justify-center bg-[#121214] p-1 sm:p-3 overflow-hidden"
      >
        {video.kind === 'gdrive' ? (
          <>
            <div
              className="relative rounded-xl overflow-hidden border border-white/10 bg-black shadow-2xl shrink-0"
              style={
                boxSize
                  ? { width: `${boxSize.width}px`, height: `${boxSize.height}px` }
                  : {
                      width: 'min(100%, calc((100dvh - 64px) * 16 / 9))',
                      aspectRatio: '16 / 9',
                    }
              }
            >
              {!isFrameLoaded && (
                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-[#161619] text-neutral-300">
                  <div className="w-8 h-8 rounded-full border-2 border-white/15 border-t-[#F09B68] animate-spin" />
                  <span className="text-xs text-neutral-400">
                    Loading video player...
                  </span>
                </div>
              )}
              <iframe
                src={video.src}
                title={video.title}
                onLoad={() => setIsFrameLoaded(true)}
                className="w-full h-full border-0"
                allow="autoplay; fullscreen; encrypted-media"
                allowFullScreen
              />
            </div>

            {/* Extra mobile portrait helper bar (hidden in landscape & desktop) */}
            {isPortrait && (
              <div className="mt-4 px-4 flex flex-col items-center gap-2.5 text-center sm:hidden">
                <div className="flex items-center gap-1.5 text-xs text-neutral-400">
                  <Smartphone className="w-3.5 h-3.5 text-[#F09B68] rotate-90" />
                  <span>Rotate phone for landscape or tap Fullscreen</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={toggleFullscreen}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F09B68] text-[#121214] text-xs font-semibold"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>Watch Fullscreen</span>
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
          </>
        ) : (
          <div className="w-full h-full max-w-[1440px] flex items-center justify-center">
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
              className="max-w-full max-h-full rounded-xl shadow-2xl bg-black cursor-pointer"
            />
          </div>
        )}
      </main>

      {/* Bottom Controls for Native Video */}
      {video.kind === 'native' && (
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
