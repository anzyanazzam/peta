# 06 — Smoothness, Marker Pinning & 360° Zoom Transition Fixes

## Date: 2026-08-18

---

## Issues Identified & Solutions

### 1. Route Line Smoothness ("line nya gak smooth")
- **Cause:** `updateTraceLine` was updating the GeoJSON line feature using sparse raw GPX trackpoints (`allCoords.slice(0, upToIndex + 1)`). Since trackpoints are ~70m apart, the trace line jumped discretely in coarse segments.
- **Solution:**
  1. Generate high-density route coordinates (~300+ points along the route via Turf interpolation) in `gpx.js`.
  2. In `animation.js`, pass both the sliced high-density points AND the exact sub-frame interpolated coordinate (`exactTraceCoord`) to `updateTraceLine`.
  3. Every single animation frame (60 FPS), the visible line tip extends continuously and smoothly behind the avatar.

### 2. Marker Pin Alignment & Offset ("pin nya atau iconnya ga stick/menempel dengan peta")
- **Cause:**
  - CSS pseudo-element `::before` on `.wp-marker-el` expanded the DOM element box bounds and shifted MapLibre's `anchor: 'bottom'` alignment.
  - Hover transform shifted the pin tip without `transform-origin: bottom center`.
  - Default MapLibre `pitchAlignment` and `rotationAlignment` were unconstrained.
- **Solution:**
  - Set `pitchAlignment: 'viewport'` and `rotationAlignment: 'viewport'` explicitly on MapLibre `Marker` instances.
  - Set explicit container dimensions on `.wp-marker-el` (40px × 40px) with `transform-origin: bottom center`.
  - Clean up CSS pulse ring positioning so it doesn't affect bounding box calculations.

### 3. 360° Zoom-In Animation & Avatar Dot Hiding ("animasi zoom in saat mau masuk 360 lalu bola nya hilang")
- **Requirement:** When triggering a 360° panorama waypoint:
  1. Instantly hide the avatar dot (ball).
  2. Smoothly animate map camera zooming in to the waypoint (`zoom: 18`, `pitch: 60`, `duration: 1200ms`).
  3. Open the full-screen 360° Pannellum viewer.
  4. On "Lanjutkan Rute" / Close: fade out panorama, zoom camera back out to normal view (`zoom: 15`, `pitch: 35`), unhide the avatar dot, and resume playback.
