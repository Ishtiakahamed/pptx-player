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
  const videoRef = useRef<HTMLVideoElement>(null);

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await containerRef.current?.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial
    }
  }, []);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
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
      className="h-screen w-screen bg-[#121214] text-white flex flex-col overflow-hidden select-none"
    >
      {/* Minimal Top Bar */}
      <header className="h-12 px-4 border-b border-white/10 bg-[#18181B]/95 backdrop-blur-md flex items-center justify-between shrink-0 z-20">
        <div className="flex items-center gap-3 min-w-0">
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
            <span className="hidden sm:inline">{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}</span>
          </button>
        </div>
      </header>

      {/* Main Stage */}
      <main className="flex-1 min-h-0 p-2 sm:p-4 flex items-center justify-center bg-[#121214]">
        {video.kind === 'gdrive' ? (
          <div className="w-full h-full flex items-center justify-center">
            <div className="w-full h-full max-w-[1440px] flex items-center justify-center">
              <div className="w-full aspect-video max-h-full rounded-xl overflow-hidden border border-white/10 bg-black shadow-2xl">
                <iframe
                  src={video.src}
                  title={video.title}
                  className="w-full h-full border-0"
                  allow="autoplay; fullscreen; encrypted-media"
                  allowFullScreen
                />
              </div>
            </div>
          </div>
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
