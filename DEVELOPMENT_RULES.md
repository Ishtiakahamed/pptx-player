# Development Rules & Architecture Log

## Phase 1: Architecture Research & Library Evaluation
1. **`pptx-preview` (v1.0.7)**: Rejected — closed-source/compiled package; does not expose OOXML `spid` on DOM elements or parse `p:timing`/`p:transition`.
2. **`pptxviewjs` (v1.1.9)**: Rejected — renders slides to a single flat `<canvas>`, preventing per-shape (`spid`) animation sequences.
3. **`PptxGenJS`**: Excluded per rules (generation library, not a renderer).
4. **`pptxtojson` (v3.0.2) + `JSZip` + Custom React/SVG/Framer Motion Renderer**: Selected — preserves `spid` (`element.id`), dimensions, backgrounds, shapes, rich text, tables, charts, media, and groups.

## Phase 2: Project Initialization
- Initialized Next.js 16.5.0 App Router + TypeScript + Tailwind CSS v4 in `C:\Users\ISHTIAK\.gemini\antigravity\scratch\pptx-player`.
- Installed `jszip`, `framer-motion`, `lucide-react`, `pptxtojson`.

## Phase 3: PPTX Parser & Rendering Engine
- Built `src/lib/pptx/xmlInspector.ts` (`JSZip` inspection of `slide*.xml`, `_rels`, media validation, legacy `.wdp`/`.emf` detection, OLE/3D element detection).
- Built `src/lib/pptx/pptxLoader.ts` (validation, progress reporting, blob URL tracking & `cleanupPresentation`).
- Built `src/components/renderer/` (`SlideRenderer`, `SlideElementRenderer`, `ChartRenderer`, `fillStyle`).

## Phase 4: Modular Animation Engine
- Built `src/lib/pptx/animationParser.ts` (`p:timing`, `p:seq`, `p:par`, `p:cTn`, `p:animEffect`, `p:animMotion`, `p:animRot`, `p:animScale`, `p:set`, `p:video`/`p:audio`, `p:transition`).
- Built `src/components/renderer/AnimatedElementWrapper.tsx` using Framer Motion keyed by `spid`.

## Phase 5: Custom Dark Presentation UI & Controls
- Built `UploadScreen.tsx`, `PresentationPlayer.tsx`, and `CompatibilityModal.tsx` with `#121214` charcoal background, `#F09B68` orange accent, keyboard shortcuts, lazy thumbnail sidebar, fullscreen toggle, and interactive progress bar.
- Verified `npx tsc --noEmit` and `npm run build` (static `/` route prerendered cleanly).

## Engineering Rules
- **Client-Side Only**: All PPTX parsing, media extraction, and rendering run locally in the browser. Zero third-party uploads.
- **No Silent Failures**: Unsupported elements, missing media, and unsupported animation effects/triggers are tracked and surfaced in the Compatibility Report.
- **Honest Fallbacks**: Approximated 3D/Morph transitions are explicitly labeled as fallbacks, never disguised as native reproduction.
