# 07-fix-avatar-gap

## Issue Analysis
The user reported a visible gap between the animated avatar dot and the end of the trace route line. This gap was originally an intentional feature (`TRACE_LAG` set to 1.5% distance) meant to make the line look like it was following the dot. However, it made the dot appear detached from the route context, especially on sharp turns or variable geometries where interpolation differences become highly visible.

## Resolutions Implemented
- **Action:** Removed `TRACE_LAG` constant entirely from `src/animation.js`.
- **Action:** Forced `state.traceProgress = state.progress` at all times inside `animationLoop` and `setProgress`.
- **Action:** In `updateFrame()`, eliminated the separate `traceCoord` interpolation. The `updateTraceLine` function now receives `avatarCoord` exactly as its sub-frame tip coordinate.
- **Result:** The route trace line now ends exactly underneath the center of the avatar 3D pin. The mathematical detachment is impossible since they strictly share the exact same `[lng, lat]` output from Turf.js interpolation.
