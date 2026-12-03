'use client';

import React, { useCallback, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  FileUp,
  Film,
  Layers,
  Link2,
  Lock,
  Play,
  Sparkles,
} from 'lucide-react';
import type { LoadProgress } from '@/lib/pptx/pptxLoader';

export const FEATURED_DRIVE_URL =
  'https://drive.google.com/file/d/1S73CgPKqHS7Px3d3UYB1P1OrJKEIA69G/view?usp=sharing';

interface UploadScreenProps {
  onFileSelected: (file: File) => void;
  onVideoUrlSelected: (url: string, title?: string) => void;
  isLoading: boolean;
  progress: LoadProgress | null;
  error: string | null;
}

export const UploadScreen: React.FC<UploadScreenProps> = ({
  onFileSelected,
  onVideoUrlSelected,
  isLoading,
  progress,
  error,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return;
      onFileSelected(files[0]);
    },
    [onFileSelected]
  );

  const onDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);
      if (isLoading) return;
      handleFiles(e.dataTransfer.files);
    },
    [handleFiles, isLoading]
  );

  const onDragOver = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const onDragLeave = useCallback((e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = videoUrlInput.trim();
    if (!trimmed) return;
    onVideoUrlSelected(trimmed);
  };

  return (
    <div className="min-h-screen w-full bg-[#121214] text-white flex flex-col items-center justify-center px-6 py-10 relative overflow-hidden">
      {/* Subtle ambient glow */}
      <div
        className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[720px] h-[420px] rounded-full opacity-15 blur-[120px]"
        style={{ background: 'radial-gradient(circle, #F09B68 0%, transparent 70%)' }}
      />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-2xl z-10 space-y-5"
      >
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#F09B68]/15 border border-[#F09B68]/30 flex items-center justify-center">
              <Play className="w-4 h-4 text-[#F09B68] fill-[#F09B68]" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-white">
                SlideStage
              </h1>
              <p className="text-xs text-neutral-400">
                PPTX & Video Presentation Player
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.04] border border-white/10 text-xs text-neutral-300">
            <Lock className="w-3.5 h-3.5 text-[#F09B68]" />
            <span>100% Local File Processing</span>
          </div>
        </div>

        {/* Featured PowerPoint Video Presentation Banner */}
        <div className="rounded-2xl border border-[#F09B68]/35 bg-gradient-to-r from-[#F09B68]/[0.12] via-[#18181B] to-[#18181B] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#F09B68]/20 border border-[#F09B68]/40 flex items-center justify-center shrink-0">
              <Film className="w-5 h-5 text-[#F09B68]" />
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-[#F09B68]">
                Featured Presentation Video
              </div>
              <h2 className="text-sm sm:text-base font-medium text-white mt-0.5">
                Animsted TE.mp4 — Original PowerPoint Animations
              </h2>
              <p className="text-xs text-neutral-400 mt-0.5">
                Watch the full exported presentation with all 3D PowerPoint transitions intact on desktop & phone.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onVideoUrlSelected(FEATURED_DRIVE_URL, 'Animsted TE.mp4')}
            className="shrink-0 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#F09B68] text-[#121214] text-sm font-semibold hover:bg-[#f3aa7e] transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4 fill-[#121214]" />
            <span>Watch Now</span>
          </button>
        </div>

        {/* Dropzone */}
        <div
          onDrop={onDrop}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onClick={() => !isLoading && inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && !isLoading) {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          className={`group relative rounded-2xl border transition-all duration-200 p-8 sm:p-11 flex flex-col items-center justify-center text-center cursor-pointer ${
            isDragging
              ? 'border-[#F09B68] bg-[#F09B68]/[0.08] scale-[1.01]'
              : 'border-white/10 bg-[#18181B]/90 hover:border-[#F09B68]/50 hover:bg-[#1C1C20]'
          } ${isLoading ? 'pointer-events-none opacity-90' : ''}`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".pptx,.mp4,.webm,.mov,application/vnd.openxmlformats-officedocument.presentationml.presentation,video/*"
            className="hidden"
            onChange={(e) => {
              handleFiles(e.target.files);
              e.target.value = '';
            }}
          />

          {isLoading && progress ? (
            <div className="w-full max-w-sm flex flex-col items-center">
              <div className="w-12 h-12 rounded-xl bg-[#F09B68]/15 border border-[#F09B68]/30 flex items-center justify-center mb-5">
                <Sparkles className="w-5 h-5 text-[#F09B68] animate-pulse" />
              </div>
              <p className="text-sm font-medium text-white mb-2">
                {progress.stage}
              </p>
              <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden mb-2">
                <motion.div
                  className="h-full bg-[#F09B68] rounded-full"
                  initial={{ width: 0 }}
                  animate={{ width: `${progress.percent}%` }}
                  transition={{ duration: 0.25 }}
                />
              </div>
              <span className="text-xs text-neutral-400 tabular-nums">
                {progress.percent}%
              </span>
            </div>
          ) : (
            <>
              <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/10 group-hover:border-[#F09B68]/40 group-hover:bg-[#F09B68]/10 flex items-center justify-center mb-4 transition-colors">
                <FileUp className="w-5 h-5 text-[#F09B68]" />
              </div>

              <h2 className="text-lg font-medium text-white mb-1.5">
                Drop a .pptx or .mp4 presentation here
              </h2>
              <p className="text-xs sm:text-sm text-neutral-400 max-w-md mb-5">
                Upload <code className="text-neutral-200 font-mono text-xs">.pptx</code> slides or an exported{' '}
                <code className="text-neutral-200 font-mono text-xs">.mp4</code> video locally in your browser.
              </p>

              <span className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/[0.08] border border-white/15 text-white text-sm font-medium group-hover:bg-[#F09B68] group-hover:text-[#121214] group-hover:border-[#F09B68] transition-colors">
                Browse Files
              </span>
            </>
          )}
        </div>

        {/* Paste Google Drive / Direct Video Link */}
        <form onSubmit={handleUrlSubmit} className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Link2 className="w-4 h-4 text-neutral-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="url"
              value={videoUrlInput}
              onChange={(e) => setVideoUrlInput(e.target.value)}
              placeholder="Or paste a Google Drive video link or direct .mp4 URL..."
              className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-[#18181B] border border-white/10 text-xs sm:text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#F09B68]"
            />
          </div>
          <button
            type="submit"
            disabled={!videoUrlInput.trim()}
            className="px-4 py-2.5 rounded-xl bg-white/[0.08] border border-white/10 text-xs sm:text-sm font-medium text-white hover:bg-white/15 disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
          >
            Play Link
          </button>
        </form>

        {/* Error Banner */}
        {error && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 flex items-start gap-3 text-sm text-red-200"
          >
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-red-100">Unable to load presentation</p>
              <p className="text-xs text-red-300/90 mt-0.5">{error}</p>
            </div>
          </motion.div>
        )}

        {/* Feature Footer */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-neutral-400">
          <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5 flex items-start gap-2.5">
            <Layers className="w-4 h-4 text-[#F09B68] shrink-0 mt-0.5" />
            <div>
              <div className="text-neutral-200 font-medium mb-0.5">PPTX & Video</div>
              <div>Interactive slide playback or full-fidelity video presentation.</div>
            </div>
          </div>
          <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5 flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-[#F09B68] shrink-0 mt-0.5" />
            <div>
              <div className="text-neutral-200 font-medium mb-0.5">OOXML Timing</div>
              <div>Parses p:timing click sequences, delays, durations & transitions.</div>
            </div>
          </div>
          <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5 flex items-start gap-2.5">
            <Lock className="w-4 h-4 text-[#F09B68] shrink-0 mt-0.5" />
            <div>
              <div className="text-neutral-200 font-medium mb-0.5">Honest Reporting</div>
              <div>Flags unsupported effects & fallback transitions transparently.</div>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
