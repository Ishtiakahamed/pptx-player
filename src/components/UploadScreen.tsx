'use client';

import React, { useCallback, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  FileUp,
  Layers,
  Lock,
  Play,
  Sparkles,
} from 'lucide-react';
import type { LoadProgress } from '@/lib/pptx/pptxLoader';

interface UploadScreenProps {
  onFileSelected: (file: File) => void;
  isLoading: boolean;
  progress: LoadProgress | null;
  error: string | null;
}

export const UploadScreen: React.FC<UploadScreenProps> = ({
  onFileSelected,
  isLoading,
  progress,
  error,
}) => {
  const [isDragging, setIsDragging] = useState(false);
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

  return (
    <div className="min-h-screen w-full bg-[#121214] text-white flex flex-col items-center justify-center px-6 py-12 relative overflow-hidden">
      {/* Subtle ambient glow */}
      <div
        className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[720px] h-[420px] rounded-full opacity-15 blur-[120px]"
        style={{ background: 'radial-gradient(circle, #F09B68 0%, transparent 70%)' }}
      />

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        className="w-full max-w-2xl z-10"
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#F09B68]/15 border border-[#F09B68]/30 flex items-center justify-center">
              <Play className="w-4 h-4 text-[#F09B68] fill-[#F09B68]" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-white">
                SlideStage
              </h1>
              <p className="text-xs text-neutral-400">
                Client-side PPTX Presentation Player
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.04] border border-white/10 text-xs text-neutral-300">
            <Lock className="w-3.5 h-3.5 text-[#F09B68]" />
            <span>100% Local Processing</span>
          </div>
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
          className={`group relative rounded-2xl border transition-all duration-200 p-10 sm:p-14 flex flex-col items-center justify-center text-center cursor-pointer ${
            isDragging
              ? 'border-[#F09B68] bg-[#F09B68]/[0.08] scale-[1.01]'
              : 'border-white/10 bg-[#18181B]/90 hover:border-[#F09B68]/50 hover:bg-[#1C1C20]'
          } ${isLoading ? 'pointer-events-none opacity-90' : ''}`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation"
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
              <div className="w-14 h-14 rounded-2xl bg-white/[0.04] border border-white/10 group-hover:border-[#F09B68]/40 group-hover:bg-[#F09B68]/10 flex items-center justify-center mb-5 transition-colors">
                <FileUp className="w-6 h-6 text-[#F09B68]" />
              </div>

              <h2 className="text-xl font-medium text-white mb-2">
                Drop your PowerPoint file here
              </h2>
              <p className="text-sm text-neutral-400 max-w-md mb-6">
                Accepts <code className="text-neutral-200 font-mono text-xs">.pptx</code> files up to 250 MB.
                Slides, media, transitions, and animations are parsed directly in your browser.
              </p>

              <span className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#F09B68] text-[#121214] text-sm font-semibold hover:bg-[#f3aa7e] transition-colors">
                Browse Files
              </span>
            </>
          )}
        </div>

        {/* Error Banner */}
        {error && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 flex items-start gap-3 text-sm text-red-200"
          >
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-medium text-red-100">Unable to load presentation</p>
              <p className="text-xs text-red-300/90 mt-0.5">{error}</p>
            </div>
          </motion.div>
        )}

        {/* Feature Footer */}
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-neutral-400">
          <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5 flex items-start gap-2.5">
            <Layers className="w-4 h-4 text-[#F09B68] shrink-0 mt-0.5" />
            <div>
              <div className="text-neutral-200 font-medium mb-0.5">Fidelity First</div>
              <div>Preserves aspect ratio, shapes, gradients, charts, tables & media.</div>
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
