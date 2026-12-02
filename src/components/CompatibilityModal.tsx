'use client';

import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import type { CompatibilityReport } from '@/types/presentation';

interface CompatibilityModalProps {
  isOpen: boolean;
  onClose: () => void;
  fileName: string;
  report: CompatibilityReport;
}

export const CompatibilityModal: React.FC<CompatibilityModalProps> = ({
  isOpen,
  onClose,
  fileName,
  report,
}) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.2 }}
            className="w-full max-w-2xl max-h-[85vh] bg-[#18181B] border border-white/10 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-white"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold">Compatibility Report</h2>
                <p className="text-xs text-neutral-400 truncate max-w-md">{fileName}</p>
              </div>
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 transition-colors"
                aria-label="Close compatibility report"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Summary Grid */}
            <div className="p-6 overflow-y-auto space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="rounded-xl bg-white/[0.03] border border-white/10 p-3">
                  <div className="text-[11px] text-neutral-400">Slides</div>
                  <div className="text-xl font-semibold text-white mt-0.5">
                    {report.totalSlides}
                  </div>
                </div>
                <div className="rounded-xl bg-white/[0.03] border border-white/10 p-3">
                  <div className="text-[11px] text-neutral-400">Elements</div>
                  <div className="text-xl font-semibold text-white mt-0.5">
                    {report.totalElements}
                  </div>
                </div>
                <div className="rounded-xl bg-white/[0.03] border border-white/10 p-3">
                  <div className="text-[11px] text-neutral-400">Animations</div>
                  <div className="text-xl font-semibold text-[#F09B68] mt-0.5">
                    {report.supportedAnimations}
                    <span className="text-xs text-neutral-400 font-normal">
                      /{report.totalAnimations}
                    </span>
                  </div>
                </div>
                <div className="rounded-xl bg-white/[0.03] border border-white/10 p-3">
                  <div className="text-[11px] text-neutral-400">Transitions</div>
                  <div className="text-xl font-semibold text-[#F09B68] mt-0.5">
                    {report.nativeTransitions + report.fallbackTransitions}
                    <span className="text-xs text-neutral-400 font-normal">
                      /{report.totalTransitions}
                    </span>
                  </div>
                </div>
              </div>

              {/* Breakdown */}
              <div className="rounded-xl bg-white/[0.02] border border-white/10 p-4 text-xs space-y-1.5 text-neutral-300">
                <div className="flex justify-between">
                  <span>Native 2D Transitions:</span>
                  <span className="font-medium text-emerald-400">{report.nativeTransitions}</span>
                </div>
                <div className="flex justify-between">
                  <span>Fallback 2D Transitions (3D/Morph approximated):</span>
                  <span className="font-medium text-amber-400">{report.fallbackTransitions}</span>
                </div>
                <div className="flex justify-between">
                  <span>Unsupported Transitions:</span>
                  <span className="font-medium text-red-400">{report.unsupportedTransitions}</span>
                </div>
                <div className="flex justify-between pt-1.5 border-t border-white/10">
                  <span>Supported Shape Animations:</span>
                  <span className="font-medium text-emerald-400">{report.supportedAnimations}</span>
                </div>
                <div className="flex justify-between">
                  <span>Fallback Shape Animations:</span>
                  <span className="font-medium text-amber-400">{report.fallbackAnimations}</span>
                </div>
                <div className="flex justify-between">
                  <span>Unsupported Shape Animations:</span>
                  <span className="font-medium text-red-400">{report.unsupportedAnimations}</span>
                </div>
              </div>

              {/* Issues list */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-2.5">
                  Detected Notes & Limitations ({report.issues.length})
                </h3>
                {report.issues.length === 0 ? (
                  <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3.5 flex items-center gap-2.5 text-xs text-emerald-200">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>No compatibility issues or fallbacks detected.</span>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {report.issues.map((issue, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-white/10 bg-white/[0.02] p-3 flex items-start gap-2.5 text-xs"
                      >
                        {issue.severity === 'unsupported' ? (
                          <XCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                        ) : issue.severity === 'warning' ? (
                          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                        ) : (
                          <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <div className="font-medium text-neutral-100">
                            {issue.slideNumber > 0 ? `Slide ${issue.slideNumber} · ` : ''}
                            {issue.title}
                          </div>
                          <div className="text-neutral-400 mt-0.5 leading-relaxed">
                            {issue.detail}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
