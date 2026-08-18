# 11-fix-missing-icons-and-2d-route

## Issue Analysis
The user reported three distinct visual bugs caused by the prior 3D refactor:
1. The route line was forced into a 3D extrusion ribbon, which was a misunderstanding of the desired aesthetic. The route should have remained a flat 2D line.
2. Waypoint (Pos) icons disappeared, although their click detection remained. This was due to an asynchronous race condition where MapLibre was trying to render the `symbol` layer before `map.loadImage()` had finished fetching and registering the custom icon images into the style sprite sheet.
3. The moving avatar dot disappeared because its layer definition was changed to a symbol pin that suffered from the same asynchronous loading issue, and its styling properties were misconfigured.

## Resolutions Implemented

### 1. Revert Route to 2D Line
- **Action:** Completely removed the `turf.buffer` logic from `addRouteLayers()` and `updateTraceLine()`.
- **Action:** Downgraded the `route-line` and `route-trace` layers from `fill-extrusion` back to standard `line` layers.
- **Styling:** Applied a vibrant glowing aesthetic by layering a blurred `route-glow` line underneath the sharp `route-line`, both using native 2D styling (`line-color`, `line-width`).

### 2. Restore Waypoint Custom Pins
- **Action:** Refactored the `loadImages` function in `initMap()` (in `src/map.js`) to use an `async` Promise architecture (`await Promise.all(...)`).
- **Result:** The map initialization now strictly waits for all custom `pin-*` images to be successfully downloaded and registered via `map.addImage()` *before* returning the map instance and proceeding to `addWaypointMarkers()`. The custom pins now appear flawlessly immediately on load.

### 3. Restore Animated Avatar Dot
- **Action:** Reverted the avatar rendering from a 3D `symbol` pin back to a highly visible, pure CSS-style native WebGL `circle` layer.
- **Styling:** The avatar now consists of two overlapping layers added at the very end of the layer stack (to guarantee top z-index):
  1. `avatar-halo`: A semi-transparent larger orange circle.
  2. `avatar-core`: A solid orange dot with a thick white stroke (`circle-stroke-width: 3`).
- **Action:** Restored the `updateAvatarPosition` toggles to correctly modify `'circle-opacity'` and `'circle-stroke-opacity'`.

The visualization is now back to a highly polished 2D glowing trace with fully visible, strictly anchored waypoint pins and an animated dot.
