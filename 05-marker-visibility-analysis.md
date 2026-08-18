# Marker Visibility & Offset Analysis

## Issue
- Avatar dot is missing or offset very far.
- Waypoint icons are missing or offset very far, but their interaction area (clickable region) remains at the correct location.

## Hypothesis
1. CSS issues: The marker elements might have incorrect CSS properties (e.g., `position: absolute`, `transform` conflicts) that override MapLibre's marker positioning.
2. Element structure: The `el` passed to `maplibregl.Marker` might have child elements that are offset relative to the parent `el`.
3. Avatar logic: The avatar marker might be initially set with `display: none` or hidden under the map due to `pitchAlignment: 'map'`.

## Plan
1. Inspect `src/waypoints.js` to see how marker elements are created and styled.
2. Inspect `src/style.css` to check for `.waypoint-marker`, `.avatar-marker`, etc.
3. Check `src/animation.js` for avatar visibility toggling.
