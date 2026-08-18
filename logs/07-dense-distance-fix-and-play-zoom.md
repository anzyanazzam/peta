# 07 — Line Cut Fix, Play Zoom-In & Exact Marker Pinning

## Date: 2026-08-18

---

## Technical Audit & Fixes

### 1. Line Crossing Map Bug ("line nya malah menyebrangi map")
- **Root Cause Identified:** `gpx.js` was generating 500 `denseCoordinates`, BUT `cumulativeDistances` was computed on the 36 raw `trackPoints`. When `animation.js` called `findNearestPointIdx(traceDistKm)`, it returned a raw trackpoint index (`0..35`) into the `denseCoordinates` array (covering only the first 175 meters!). Appending `exactCurrentCoord` at 1.5 km caused MapLibre to draw a straight diagonal line across the entire map from 175m to 1500m!
- **Fix:** In `gpx.js`, `cumulativeDistances` is computed directly on `denseCoordinates` (500 points). Index matching is 1:1 and perfectly aligned. The line strictly follows the road curve without shortcutting.

### 2. Icon Exact Coordinate Alignment ("taruh iconnya persis di koordinatnya")
- **Root Cause Identified via Node PNG Analysis:**
  - `icon pos minum.png`: 500×500 canvas had 68px (13.6%) empty transparent padding at the bottom!
  - `icon pos stempel.png`: 500×500 canvas had 46px (9.2%) empty transparent padding at the bottom!
  - MapLibre's `anchor: 'bottom'` was aligning the bottom of the empty space, causing the visual pin tip to float 10-14% above the coordinate.
- **Fix:** Programmatically cropped PNG icons using Node.js script. Trimming empty padding makes the bottom pixel of the image file match the visual pin tip exactly.

### 3. Start Play Zoom-In (~300m / Zoom 17.8) ("saat play dari atas langsung zoom deket bgt")
- On initial load: overview mode (`fitRouteToView`).
- On tapping Play (▶): Camera smoothly flies down to close tracking view (`zoom: 17.8`, `pitch: 58°`, ~300m elevation) in 1200ms.
- Avatar dot stays visible on map; camera follows at `zoom: 17.8`, `pitch: 58°`.

### 4. Smooth & Slow Zoom-In to 360° ("zoom in saat masuk 360 harus smooth dan slowly")
- On waypoint trigger (crossing or click):
  1. Camera performs a slow 2.0-second zoom-in flyTo (`zoom: 18.5`, `pitch: 65°`, `duration: 2000ms`).
  2. Avatar dot fades out smoothly.
  3. At 1900ms, full-screen 360° Pannellum overlay fades in.
- On close / "Lanjutkan Rute":
  1. Overlay fades out.
  2. Camera eases back out to `zoom: 17.8`, `pitch: 58°` over 1200ms.
  3. Avatar dot fades back in.
  4. Playback resumes.
