# 08-anchor-all-waypoints

## Issue Analysis
Only the start and finish points felt anchored, while interactive waypoints (Pos Minum, Sedotan, Stempel) floated around wildly when the map was zoomed out or pitched. This was because they were being rendered as DOM elements (`maplibregl.Marker`) layered on top of the WebGL canvas, which is known to cause synchronization issues during rapid 3D camera transforms.

## Resolutions Implemented
- **Action:** Refactored `addWaypointMarkers()` in `src/waypoints.js` to build a pure GeoJSON `FeatureCollection` containing all waypoints.
- **Action:** Loaded the local 3D pin images (`icon-pos-stempel.png`, `icon-pos-minum.png`) natively into the MapLibre style via `map.loadImage()` and `map.addImage()` in `src/map.js`.
- **Action:** Replaced the HTML markers with a native MapLibre `symbol` layer (`waypoints-layer`) reading from a GeoJSON source.
- **Action:** Applied the strict draping properties requested:
  - `"icon-pitch-alignment": "map"` (ties the anchor to the map's terrain plane).
  - `"icon-rotation-alignment": "viewport"` (ensures the pin faces the camera vertically, aka billboarding).
  - `"icon-keep-upright": true`
  - `"icon-allow-overlap": true`
- **Action:** Rewired the DOM `click` event listeners to a map-level `map.on('click', 'waypoints-layer', ...)` to retain interactivity (popup & 360° photo triggering) while using WebGL rendering.
- **Result:** All waypoints are now structurally identical to the map tiles. They will completely stick to the geographic coordinates at any zoom level, pitch, or bearing without floating.
