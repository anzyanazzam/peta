# 09-implement-3d-visuals

## Issue Analysis
The map felt flat compared to Strava or Relive 3D visualizations. The route line lacked volume, and the avatar was just a flat 2D CSS circle that didn't provide any sense of scale or depth when exploring the map in 3D pitch.

## Resolutions Implemented
- **Action (Route):** Refactored `route-line` and `route-trace` from flat `line` layers to `fill-extrusion` layers.
- **Action (Geometry):** To feed polygons into `fill-extrusion`, the GPX `LineString` is dynamically buffered using `Turf.js` (`turf.buffer` with a small radius) to create a thick physical ribbon path.
- **Action (Depth):** Set `fill-extrusion-height` to give the route a slight vertical thickness (1.5m for base route, 2m for the trace), making the route physically lift off the terrain and interact with MapLibre's built-in light shading.
- **Action (Avatar):** Removed the 2D SVG-style circle layer for the avatar. Replaced it with a native MapLibre `symbol` layer loading a pre-rendered 3D image (`pin-default` / `icon-pos-stempel.png`).
- **Action (Avatar Properties):** The avatar pin now also uses `icon-pitch-alignment: map` and `icon-rotation-alignment: viewport` so it stands up beautifully like a 3D object on the extrusion line.
- **Result:** The entire scene now has inherent geometric depth. The trace line behaves like a solid physical path, and the avatar is a 3D pin driving along it.
