# 06-fix-marker-zoom-bug

## Issue Analysis
The moving avatar dot and waypoint icons were detaching from the geographic coordinates during map zoom out and pitch changes. This occurred because HTML-based `maplibregl.Marker`s inherently float above the WebGL map canvas and can suffer from synchronization or bounding-box issues when the view changes rapidly or pitches in 3D. 

## Resolutions Implemented

### 1. Refactored Avatar to GeoJSON WebGL Layer
- **Action:** Removed `avatar-marker-el` (HTML marker) entirely from `src/animation.js`.
- **Action:** Created a new GeoJSON `Point` source (`avatar-source`) and two `circle` layers (`avatar-halo` and `avatar-core`) in `src/map.js` inside `addRouteLayers()`.
- **Action:** The avatar now inherently renders inside the MapLibre WebGL context.
- **Action:** Added `updateAvatarPosition(coord, isVisible)` to dynamically update the source via `setData()` inside the `requestAnimationFrame` loop.
- **Result:** The moving dot is now strictly anchored to the map surface, scales appropriately, and perfectly tracks the coordinate during any camera zoom or pitch changes.

### 2. Applied Map Alignment to All Custom Pins
- **Action:** Updated `createMarker()` in `src/waypoints.js`.
- **Action:** Forced `pitchAlignment: 'map'` and `rotationAlignment: 'map'` on all interactive HTML markers (Pos Minum, Stempel, Sedotan).
- **Result:** The custom pins no longer "stand up" into the viewport camera (`pitchAlignment: 'viewport'`), preventing them from appearing vertically offset when the map pitches to 58°. They now lie flat against the route path on the map surface, matching the behavior of the start/finish points and the new GeoJSON avatar dot.

### 3. Z-Index and Rendering Order
- **Action:** The avatar `circle` layers were added *after* the `route-trace` and `route-line` layers, ensuring the core dot and halo render directly on top of the trace line but strictly within the map canvas bounds.

All components now respect the 3D map bounds and will not detach when panning or zooming.
