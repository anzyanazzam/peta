# 08 — Google Hybrid POIs, Snapped Waypoints, 1s Pause & 120s Duration

## Date: 2026-08-18

---

## Solutions Implemented

### 1. Google Maps Hybrid Tiles (POIs, Musholla, Restaurants, Streets)
- **Change:** Updated Google Maps tile layer from `lyrs=s` (pure satellite) to `lyrs=y` (Hybrid Satellite + Vectors & Labels).
- **Result:** Mosque (musholla), restaurant, shop, school, landmark, and road name labels automatically render overlaid on top of satellite imagery.

### 2. Waypoint Icon Route Alignment
- **Change:** Snapped waypoints to exact `denseCoordinates` (`wp.snappedLon, wp.snappedLat`).
- **Result:** Waypoint markers sit 100% dead center on the route line without any offset.

### 3. Slower Animation Pace (120s @ 1×)
- **Change:** Updated `ANIMATION_DURATION_MS` from 60,000ms to **120,000ms** (2 minutes at 1× speed).
- **Result:** Calm, smooth, readable playback pace.

### 4. 1-Second Pause at Waypoint Before Smooth 360 Zoom
- **Sequence:**
  1. Avatar arrives at waypoint → `pause()`.
  2. Dwell / stay still at waypoint for 1.0 second (1000ms) with avatar dot visible.
  3. Fade out avatar dot (`setAvatarVisible(false)`) and initiate slow camera zoom-in (`zoom: 18.5`, `pitch: 62°`, `duration: 2000ms`).
  4. At t = 3000ms, open full-screen 360° panorama viewer.

### 5. Avatar Dot Visibility Guarantee
- **Change:** Set high `z-index: 100` on `.avatar-marker-el` and updated `setAvatarVisible(visible)` to toggle both `display` and `opacity`.
- **Result:** Avatar dot is bright, crisp, glowing, and 100% visible on map view/playback.
