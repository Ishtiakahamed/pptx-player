# Animation & Transition Compatibility Report

This document details how **SlideStage** parses and executes PowerPoint OpenXML (`p:timing` and `p:transition`) data, and clearly distinguishes native 2D web reproduction from 2D fallbacks and unsupported features.

## 1. Shape Animations (`<p:timing>`)

### Supported Native / Direct Mapping
| PowerPoint Effect | OOXML Source | Web Engine Behavior |
|---|---|---|
| **Appear / Disappear** | `presetID="1"` (`entr` / `exit`), `p:set` | Instant visibility toggle at step index |
| **Fade / Fade Out** | `presetID="10"`, `p:animEffect filter="fade"` | Opacity transition respecting `dur` & `delay` |
| **Fly In / Fly Out** | `presetID="2"` + `presetSubtype` direction | Directional translation from/to slide edge |
| **Wipe** | `presetID="22"`, `p:animEffect filter="wipe(...)"` | CSS `clip-path` directional reveal |
| **Zoom / Zoom Out** | `presetID="23"` | Scale + opacity transition |
| **Grow / Shrink** | `presetID="6"`, `p:animScale` | Scale transform (`scaleX`, `scaleY`) |
| **Spin** | `presetID="8"`, `p:animRot` (`by` / 60000) | Rotation transform in degrees |
| **Motion Path** | `p:animMotion` (`path` start→end delta) | Linear translation across slide coordinates |
| **Embedded Media** | `p:video` / `p:audio` (`cMediaNode`) | HTML5 `<video>` / `<audio>` playback |

### Trigger & Sequencing Support
- **On Click** (`nodeType="clickEffect"`): Grouped into discrete `stepIndex` steps; `ArrowRight` / `Space` / stage click advances through steps before advancing to the next slide.
- **With Previous** (`nodeType="withEffect"`): Executes in parallel within the same `stepIndex`.
- **After Previous** (`nodeType="afterEffect"`): Accumulates sequential `delayMs` from prior sibling duration.

### Explicitly Unsupported / Flagged
- Complex multi-segment Bezier motion paths (approximated as start-to-end linear delta or flagged).
- Text-by-letter / word-by-word build animations (`p:bldP` sub-element text ranges).
- Emphasis color/font/shimmer presets (`animClr`, unknown `presetID`s) — flagged as `unsupported` in the Compatibility Modal without faking arbitrary effects.

## 2. Slide Transitions (`<p:transition>`)

### Native 2D Web Transitions
- `fade`, `dissolve`, `reveal` -> Cross-fade
- `push`, `cover`, `pull`, `uncover`, `pan` -> Directional slide
- `wipe`, `blinds`, `split` -> Clip-path wipe
- `circle`, `diamond`, `zoom` -> Scale + fade zoom

### Honesty-Labeled 2D Fallbacks (3D / Shader / Morph)
Browsers cannot natively reproduce PowerPoint's proprietary 3D GPU shader transitions 1:1. When detected in `<p:transition>`, they are explicitly marked `(fallback)` in the player UI and Compatibility Report:
- `p15:prstTrans prst="curtains"` -> Cross-fade fallback
- `p15:prstTrans prst="airplane"` -> Directional slide fallback
- `p15:prstTrans prst="origami"` -> Cross-fade fallback
- `p15:prstTrans prst="fallOver"` -> Slide fallback
- `p14:prism` -> Slide fallback
- `p159:morph` -> Cross-fade fallback
- `p14:ripple` -> Cross-fade fallback
- `p:checker` -> Wipe fallback
- `p:random` -> Cross-fade fallback

## 3. Sample File Test (`Animsted TE.pptx`)
- **Slides**: 17 (`960 × 540`)
- **Media**: 44 embedded assets (`.png`, `.jpg`, `.svg`, plus `.wdp` HD Photo flagged in Compatibility Report as non-browser-native)
- **Transitions**: All 17 slides have `<p:transition>` (`curtains`, `airplane`, `pan`, `pull`, `prism`, `circle`, `fallOver`, `morph`, `checker`, `reveal`, `ripple`, `random`, `blinds`, `origami`)
- **Timing**: Slide 4 contains `<p:timing>` with `<p:video>` (`cMediaNode` targeting `spid="4"`).
