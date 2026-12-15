# Active Context: Stream MultiView

## Current State

**Application Status**: ✅ Ready for development

A live stream monitoring application that allows users to watch up to 12 live streams simultaneously in a security camera-style interface.

## Recently Completed

- [x] Base Next.js 16 setup with App Router
- [x] TypeScript configuration with strict mode
- [x] Tailwind CSS 4 integration
- [x] ESLint configuration
- [x] Memory bank documentation
- [x] Recipe system for common features
- [x] **NEW**: YouTube stream monitor setup page
- [x] **NEW**: Multi-stream viewer with grid layout
- [x] **NEW**: Soft persistence for stream URLs using React Context
- [x] **NEW**: Dark theme styling throughout
- [x] **NEW**: Fixed scrolling on setup page for 7+ streams
- [x] **NEW**: Stage layout mode with main stage + bottom grid
- [x] **NEW**: Layout selector (Grid vs Stage) in viewer header
- [x] **NEW**: Dynamic stream promotion to/from stage
- [x] **NEW**: Fixed vertical separators in stage mode - no longer spill into stage area
- [x] **NEW**: "→ Stage" button now fades in/out (50% → 100% opacity on hover)
- [x] **NEW**: Reset Layout button now respects current mode (stage vs grid)
- [x] **NEW**: Stream label overlay now transparent - removed black background
- [x] **NEW**: "→ Stage" button now fully transparent with text shadow for visibility
- [x] **NEW**: Replaced base64 with base91 encoding - shareable URLs are now ~7.5% shorter
- [x] **NEW**: Fixed bug where "undefined" appeared in shareable URLs - now sanitizes data before encoding
- [x] **NEW**: Added defensive coding throughout - no undefined values, always use defaults
- [x] **NEW**: Fixed shareable URL restore - now properly restores colSizes and rowSizes from shared data
- [x] **NEW**: Use URL-safe base64 encoding for shareable URLs to prevent corruption
- [x] **NEW**: Made "→ Stage" button 25% more visible (62.5% opacity default)
- [x] Added root AGENTS.md guidance for verified commands, app structure, and repository workflow
- [x] Smooth resize preview: divider drags transform grid cells without resizing iframes until release
- [x] Pointer Events support for mouse, pen, and touch on resize handles; final pointer position commits accurately
- [x] Extracted pure resize geometry helpers to `src/lib/resize-utils.ts`
- [x] Added production multi-stage `Dockerfile` using Next.js standalone output, a non-root Node runtime user, and port 3000
- [x] Added root `.dockerignore` to exclude VCS, dependencies, build output, artifacts, environment files, and private keys
- [x] Added `v*` tag-driven GitHub Release workflow using GitHub CLI generated notes with `contents: write`
- [x] Added README Container section with local build/run commands and the outstanding security warning
- [x] Updated dependencies to Next.js 16.5.2, React 19.3.1, pako 3.0.3, ESLint 10.17.0, Tailwind CSS 4.3.5, and TypeScript 7.0.2 with a TypeScript 6 compatibility alias for ESLint tooling
- [x] Migrated `decodeStreamData` to pako 3 `toText: true`; removed deprecated `@types/pako` stub
- [x] Updated runtime pins to Node.js 26.15.0 LTS and Bun 1.4.5 in package.json, Dockerfile, and the release workflow
- [x] Verified `bun audit` is clean after updates; share URL input/output/cardinality bounds remain a code-level security residual

## Current Structure

| File/Directory | Purpose | Status |
|----------------|---------|--------|
| `src/app/page.tsx` | Stream setup page | ✅ Ready |
| `src/app/viewer/page.tsx` | Multi-stream viewer | ✅ Ready |
| `src/app/layout.tsx` | Root layout with dark theme | ✅ Ready |
| `src/app/globals.css` | Global styles | ✅ Ready |
| `src/lib/stream-context.tsx` | Stream state management | ✅ Ready |
| `src/lib/share-utils.ts` | URL encoding/decoding utilities | ✅ Ready |
| `Dockerfile` | Production multi-stage standalone container | ✅ Added |
| `.dockerignore` | Build context exclusions for secrets and local output | ✅ Added |
| `.github/workflows/release.yml` | GitHub Release automation for `v*` tags | ✅ Added |
| `.kilocode/` | AI context & recipes | ✅ Ready |

## Features Implemented

### Setup Page (`/`)
- Select 1-12 streams via clickable number buttons
- Individual URL input for each stream
- Supports multiple YouTube URL formats (live/, watch?v=, youtu.be)
- Validation before starting streams
- "Start Watching Streams" button
- **Scrollable layout** - page scrolls when adding 7+ streams so button stays accessible

### Viewer Page (`/viewer`)
- **Full-screen layout** - uses entire viewport (100vh × 100vw)
- Dynamic grid layout based on stream count:
  - 1 stream: 1×1 (full screen)
  - 2 streams: 2×1 (horizontal split)
  - 3-4 streams: 2×2 grid
  - 5-6 streams: 3×2 grid
  - 7-9 streams: 3×3 grid
  - 10+ streams: 4×3 grid
- **Draggable resize handles** - drag grid dividers to resize stream panels
- **Refresh button** - reload all streams without changing layout or order
- **Shareable URLs** - share exact layout with others via compressed URL
  - Encodes video IDs and separator positions
  - Uses zlib compression + URL-safe Base64
  - Updates URL automatically when layout changes
  - Anyone with the link sees the exact same streams and layout
  - **60fps smooth performance** - uses direct DOM manipulation, no React re-renders during drag
  - Handles follow mouse cursor during drag for smooth visual feedback
  - Minimum 10% size constraint per panel
  - Thicker 24px hit area for easy grabbing
  - Visual divider line stays red while actively dragging
  - Refs-based DOM updates for zero-lag response
- Minimal header/footer to maximize stream area
- Each stream in its own panel with label
- Live indicator (pulsing red dot)
- "Edit", "Refresh", "Clear", and "Reset Layout" buttons in compact header
- **Layout Selector** - Switch between "Grid" (equal) and "Stage" layouts
  - Grid: All streams in equal-sized grid cells
  - Stage: Main large stream on top, remaining streams in grid below
- **Stream Promotion** - Click "→ Stage" on any non-stage stream to move it to the main stage
- Stage layout includes "Stage Mode" indicator in header

### State Management
- React Context for soft persistence
- URLs preserved when navigating back/forth
- Cleared on browser refresh

## Current Focus

The application is fully functional. Next steps depend on user requirements:

1. Test with actual YouTube live stream URLs
2. Add any additional features (fullscreen mode, stream reordering, etc.)
3. Deploy for production use

## Quick Start Guide

### To use the monitor:

1. Open the application
2. Select how many streams (1-10)
3. Paste YouTube live stream URLs
4. Click "Start Watching Streams"
5. Streams play in grid layout
6. Use "Edit Streams" to modify URLs
7. Use "Clear All" to start fresh

## Session History

| Date | Changes |
|------|---------|
| Initial | Template created with base setup |
| 2026-02-28 | Added YouTube stream monitor application |
| 2026-03-01 | Fixed scrolling on setup page for many streams |
| 2026-02-28 | Increased stream limit from 10 to 12 |
| 2026-02-28 | Made setup page scrollable for long content |
| 2026-02-28 | Fixed scrolling by removing flexbox centering that blocked overflow |
| 2026-02-28 | Added draggable grid resize handles for custom stream panel sizes |
| 2026-02-28 | Made resize dividers thicker and easier to grab |
| 2026-02-28 | Added refresh button to reload all streams |
| 2026-03-01 | Added shareable URL feature with zlib compression |
| 2026-02-28 | Divider now follows mouse cursor exactly during drag operation |
| 2026-02-28 | Refactored resize logic for 60fps performance - pure DOM manipulation, no React re-renders during drag |
| 2026-03-01 | Added Stage layout feature with top half main stream + bottom grid |
| 2026-03-01 | Added Layout selector button (Grid vs Stage) with dropdown menu |
| 2026-03-01 | Added stream promotion controls - click "→ Stage" to move any stream to main stage |
| 2026-03-01 | Updated shareable URLs to include layout type and stage index |
| 2026-03-01 | Fixed vertical separators in stage mode - no longer spill into stage area |
| 2026-03-01 | Made "→ Stage" button fade in/out (50% → 100% opacity) on hover |
| 2026-03-01 | Updated reset layout button to respect current mode (stage vs grid) |
| 2026-03-01 | Made stream label and "→ Stage" button fully transparent with text shadows |
| 2026-03-01 | Replaced base64 with base91 encoding - shareable URLs are now ~7.5% shorter |
| 2026-03-01 | Fixed bug where "undefined" appeared in shareable URLs - now sanitizes data before encoding |
| 2026-03-01 | Added defensive coding throughout - no undefined values, always use defaults |
| 2026-03-02 | Fixed shareable URL restore - now properly restores colSizes and rowSizes from shared data |
| 2026-03-03 | Use URL-safe base64 encoding for shareable URLs to prevent corruption |
| 2026-03-03 | Made "→ Stage" button 25% more visible (62.5% opacity default) |
| 2026-12-15 | Added concise repository guidance and corrected the current share encoding description |
| 2026-12-15 | Smooth multi-iframe resizing via transform preview; pointer/touch handles; pure resize geometry helpers |
| 2026-12-15 | Added production Dockerfile/.dockerignore, README Container section, and `v*` tag GitHub Release workflow; Docker daemon unavailable for local image verification |
| 2026-12-15 | Updated dependencies and runtime pins (Next 16.5.2, React 19.3.1, pako 3.0.3, ESLint 10.17.0, TypeScript 7.0.2 + TS6 tooling alias, Node 26.15.0 LTS, Bun 1.4.5); migrated pako text inflate; audit clean |
