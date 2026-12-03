'use client';

import React from 'react';
import {
  VideoPresentationPlayer,
  type VideoSource,
} from '@/components/VideoPresentationPlayer';

const PRESENTATION_VIDEO: VideoSource = {
  kind: 'gdrive',
  title: 'Animsted TE — Presentation',
  src: 'https://drive.google.com/file/d/1S73CgPKqHS7Px3d3UYB1P1OrJKEIA69G/preview?autoplay=1',
  externalUrl:
    'https://drive.google.com/file/d/1S73CgPKqHS7Px3d3UYB1P1OrJKEIA69G/view?usp=sharing',
};

export default function HomePage() {
  return <VideoPresentationPlayer video={PRESENTATION_VIDEO} />;
}
