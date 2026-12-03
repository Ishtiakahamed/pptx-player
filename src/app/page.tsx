'use client';

import React, { useCallback, useEffect, useState } from 'react';
import type { ParsedPresentation } from '@/types/presentation';
import { cleanupPresentation, loadPptxFile, type LoadProgress } from '@/lib/pptx/pptxLoader';
import { UploadScreen } from '@/components/UploadScreen';
import { PresentationPlayer } from '@/components/PresentationPlayer';
import {
  VideoPresentationPlayer,
  type VideoSource,
} from '@/components/VideoPresentationPlayer';

function parseVideoUrl(rawUrl: string, customTitle?: string): VideoSource {
  const driveMatch = rawUrl.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (driveMatch) {
    const fileId = driveMatch[1];
    return {
      kind: 'gdrive',
      title: customTitle || 'Google Drive Presentation Video',
      src: `https://drive.google.com/file/d/${fileId}/preview`,
      externalUrl: rawUrl,
    };
  }
  return {
    kind: 'native',
    title: customTitle || rawUrl.split('/').pop() || 'Video Presentation',
    src: rawUrl,
    externalUrl: rawUrl,
  };
}

export default function HomePage() {
  const [presentation, setPresentation] = useState<ParsedPresentation | null>(null);
  const [videoSource, setVideoSource] = useState<VideoSource | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState<LoadProgress | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      cleanupPresentation(presentation);
    };
  }, [presentation]);

  useEffect(() => {
    return () => {
      if (videoSource?.src.startsWith('blob:')) {
        URL.revokeObjectURL(videoSource.src);
      }
    };
  }, [videoSource]);

  const handleFileSelected = useCallback(async (file: File) => {
    setError(null);
    const lower = file.name.toLowerCase();

    if (lower.endsWith('.mp4') || lower.endsWith('.webm') || lower.endsWith('.mov')) {
      const blobUrl = URL.createObjectURL(file);
      setVideoSource({
        kind: 'native',
        title: file.name,
        src: blobUrl,
      });
      return;
    }

    setIsLoading(true);
    setProgress({ percent: 5, stage: 'Validating file...' });

    try {
      const parsed = await loadPptxFile(file, (p) => setProgress(p));
      setPresentation(parsed);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'An unexpected error occurred while parsing the presentation.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleVideoUrlSelected = useCallback((url: string, title?: string) => {
    setError(null);
    setVideoSource(parseVideoUrl(url, title));
  }, []);

  const handleExit = useCallback(() => {
    cleanupPresentation(presentation);
    if (videoSource?.src.startsWith('blob:')) {
      URL.revokeObjectURL(videoSource.src);
    }
    setPresentation(null);
    setVideoSource(null);
    setProgress(null);
    setError(null);
  }, [presentation, videoSource]);

  if (presentation) {
    return <PresentationPlayer presentation={presentation} onExit={handleExit} />;
  }

  if (videoSource) {
    return <VideoPresentationPlayer video={videoSource} onExit={handleExit} />;
  }

  return (
    <UploadScreen
      onFileSelected={handleFileSelected}
      onVideoUrlSelected={handleVideoUrlSelected}
      isLoading={isLoading}
      progress={progress}
      error={error}
    />
  );
}
