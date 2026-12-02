# SlideStage — Custom PPTX Presentation Player

A production-ready, client-side PowerPoint (`.pptx`) presentation player built with **Next.js App Router**, **TypeScript**, **Tailwind CSS**, **JSZip**, **pptxtojson**, **Framer Motion**, and **Lucide Icons**.

## Features

- **100% Client-Side Processing**: Drag-and-drop or browse `.pptx` files (up to 250 MB). Files are parsed locally in the browser and never uploaded to third-party servers.
- **High-Fidelity Slide Rendering**: Preserves native slide dimensions, aspect ratio, backgrounds (solid, linear/radial gradients, images), SVG/preset shapes, rich text, tables, charts, images, videos, audio, and grouped elements.
- **OOXML Animation & Transition Engine**:
  - Directly inspects `ppt/slides/slide*.xml` and `ppt/slides/_rels/slide*.xml.rels` via `JSZip`.
  - Parses `<p:timing>` (`p:seq`, `p:par`, `p:cTn`, `p:animEffect`, `p:animMotion`, `p:animRot`, `p:animScale`, `p:set`, `p:video`, `p:audio`) and `<p:transition>`.
  - Supports click-triggered animation sequences (`onClick`), `withPrevious`, `afterPrevious`, delays, and durations.
  - Advances click-triggered animation steps before moving to the next slide.
- **Honest Compatibility Report**: Never silently discards unsupported elements or fakes unsupported effects. Surfaces native vs. fallback transitions, unsupported presets, fonts, and legacy media formats (e.g. `.wdp`, `.emf`) in an in-app Compatibility Modal.
- **Custom Dark Presentation Interface**:
  - Dark charcoal (`#121214`) with `#F09B68` orange accents.
  - Fullscreen toggle (`F`), Play/Pause autoplay, interactive progress bar, lazy-rendered slide overview thumbnails, and keyboard navigation (`ArrowRight`, `Space`, `ArrowLeft`, `Home`, `End`, `Escape`).

## Local Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Production Build

```bash
npm run build
npm run start
```

## Vercel Deployment Guide

This application is 100% client-side with zero native server binaries or API keys required.

1. Push this repository to GitHub, GitLab, or Bitbucket.
2. Import the project in the [Vercel Dashboard](https://vercel.com/new).
3. Keep the default **Next.js** framework preset (`npm run build`).
4. No environment variables are required.
5. Click **Deploy**. The `/` route is statically prerendered and all PPTX parsing executes in the visitor's browser.

## Project Structure

- `src/app/page.tsx` — Root entry managing upload state, presentation lifecycle, and object URL cleanup.
- `src/lib/pptx/pptxLoader.ts` — File validation, progress reporting, `pptxtojson` parsing, and `JSZip` XML inspection orchestration.
- `src/lib/pptx/xmlInspector.ts` — `JSZip` inspector for `slide*.xml`, `_rels`, media validation, and unsupported OOXML elements.
- `src/lib/pptx/animationParser.ts` — OOXML `<p:timing>` and `<p:transition>` parser.
- `src/components/renderer/` — Proportional `SlideRenderer`, `SlideElementRenderer`, `AnimatedElementWrapper`, and `ChartRenderer`.
- `src/components/PresentationPlayer.tsx` — Presentation stage, keyboard shortcuts, thumbnail sidebar, and transport controls.
- `src/components/CompatibilityModal.tsx` — Detailed compatibility report modal.
