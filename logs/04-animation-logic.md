# 04 — Animation Logic

## Date: 2026-08-18

---

## Animation Architecture

### Core Loop
```
requestAnimationFrame(loop)
  └── elapsed = timestamp - lastTimestamp
  └── delta = elapsed / (TOTAL_MS / speed)
  └── progress += delta  (clamped 0..1)
  └── updateFrame(progress)
       ├── turf.along(line, distance) → interpolated [lng, lat]
       ├── Compute bearing (look-ahead + smooth damping)
       ├── avatarMarker.setLngLat(coord)
       ├── updateTraceLine(coords, upToIndex)
       └── map.easeTo(center, bearing, pitch)
```

### Smooth Interpolation (Turf.js)
- `turf.lineString(coordinates)` — builds the GeoJSON LineString
- `turf.along(line, distanceKm)` — returns interpolated point at exact distance
- Result: **perfectly smooth** animation even with sparse GPX points
- Bearing computed with look-ahead/look-behind ±15m for stability

### Bearing Damping
```js
bearingDelta = ((newBearing - lastBearing + 540) % 360) - 180
lastBearing += bearingDelta * 0.15  // Exponential smoothing factor
```
- Prevents camera snapping/jitter during turns
- Factor 0.15 gives a nice ~6-frame damping delay

### Speed Control
| Speed | Total Duration |
|---|---|
| 1× | 30 seconds |
| 2× | 15 seconds |
| 4× | 7.5 seconds |
| 8× | 3.75 seconds |

### Scrubbing Implementation
- Touch/mouse events on progress track
- `setProgress(p)` → calls `updateFrame(p)` immediately
- During drag: stops animation frame updates to UI to avoid conflict
- On release: resumes from new position

### Camera Follow
```js
map.easeTo({
  center: [lng, lat],
  zoom: 16.5,
  pitch: 52,
  bearing: smoothedBearing,
  duration: 300ms,
  easing: cubic-out
})
```
- 300ms easing prevents stuttering between frames
- Cubic-out easing feels natural (fast start, slow end)
- Pitch 52° gives a good "runner's eye view" perspective

---

## Elapsed Time Calculation
- Uses actual GPX timestamps from Segment 1
- Start: `2026-08-18T02:05:28Z`
- End: `2026-08-18T02:10:32Z`
- Total: **~5 minutes 4 seconds** (304 seconds)
- `elapsedSec = progress * 304`

---

## Elevation Chart
- Canvas 2D rendering
- Shows full route elevation profile as filled area chart
- Orange gradient fill matches brand color
- Rendered once on init (static, not animated)
- Elevation range: 337–345m (very subtle but visible)
