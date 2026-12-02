'use client';

import React, { useCallback, useEffect, useState } from 'react';
import type { ParsedPresentation } from '@/types/presentation';
import { cleanupPresentation, loadPptxFile, type LoadProgress } from '@/lib/pptx/pptxLoader';
import { UploadScreen } from '@/components/UploadScreen';
import { PresentationPlayer } from '@/components/PresentationPlayer';

export default function HomePage() {
  const [presentation, setPresentation] = useState<ParsedPresentation | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState<LoadProgress | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      cleanupPresentation(presentation);
    };
  }, [presentation]);

  const handleFileSelected = useCallback(async (file: File) => {
    setError(null);
    setIsLoading(true);
    setProgress({ percent: 5, stage: 'Validating file...' });

    try {
      const parsed = await loadPptxFile(file, (p) => setProgress(p));
      setPresentation(parsed);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'An unexpected error occurred while parsing the PPTX file.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleExit = useCallback(() => {
    cleanupPresentation(presentation);
    setPresentation(null);
    setProgress(null);
    setError(null);
  }, [presentation]);

  if (presentation) {
    return <PresentationPlayer presentation={presentation} onExit={handleExit} />;
  }

  return (
    <UploadScreen
      onFileSelected={handleFileSelected}
      isLoading={isLoading}
      progress={progress}
      error={error}
    />
  );
}
