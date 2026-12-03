'use client';

import React from 'react';
import {
  VideoPresentationPlayer,
  type VideoSource,
} from '@/components/VideoPresentationPlayer';

const PRESENTATION_VIDEO: VideoSource = {
  kind: 'native',
  title: '',
  src: '/presentation.mp4',
};

export default function HomePage() {
  return <VideoPresentationPlayer video={PRESENTATION_VIDEO} />;
}
