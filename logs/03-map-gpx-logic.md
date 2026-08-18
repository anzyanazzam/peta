# 03 — Map & GPX Logic

## Date: 2026-08-18

---

## GPX Parsing Strategy

### Primary Track Segment Selection
The GPX file contains **two track segments**:
1. Segment 1: 36 points with timestamps and elevation — **used for animation**
2. Segment 2: 12 simplified waypoints — ignored (subset of segment 1)

Selection logic: prefer segment with most points AND timestamps.

### Waypoint Classification

| GPX Name | Sym | Classification | Interactive | Photo | Icon |
|---|---|---|---|---|---|
| panggung/start | Flag, Green | `start` | No | — | 🏁 emoji |
| Via Point 1/3/4/9/10 | Flag, Blue | `via` | No | — | Hidden |
| pos minum 1/2/3 | Drinking Water | `minum` | Yes | pos minum N.jpg | icon pos minum.png |
| pos stempel | Alert | `stempel` | Yes | pos stempel.jpg | icon pos stempel.png |
| pos sedotan | Alert | `sedotan` | Yes | pos sedotan.jpg | icon pos minum.png |
| Destination | Flag, Red | `finish` | No | — | 🏆 emoji |

### Progress Mapping
Each waypoint is snapped to the nearest track point, then its progress (0..1) is computed as:
```
progress = cumulativeDistance[nearestIdx] / totalDistance
```

These progress values are used to:
1. Place tick marks on the progress bar
2. Determine which waypoint label shows during animation
3. Trigger waypoint highlight animations

---

## Map Architecture

### Tile Sources (priority order)
1. **Google Satellite** — `mt0/mt1.google.com/vt/lyrs=s` — highest resolution, ~20 zoom
2. **ESRI World Imagery** — `arcgisonline.com` — free, no key, zoom 19
3. **OpenStreetMap** — fallback, shows roads (non-satellite)

### Layer Stack (bottom to top)
```
[Satellite/Raster Layer]
  ↓
[route-glow]   — thick orange blur (ambient glow)
  ↓
[route-line]   — thin white dimmed path (untraversed route)
  ↓
[route-trace-glow] — growing orange blur trace
  ↓
[route-trace]  — solid orange growing trace line
  ↓
[waypoint markers]  — MapLibre Marker elements
  ↓
[avatar marker]     — animated running dot
```

### Source Switching Strategy
When the user switches tile sources:
1. Store current camera state (center, zoom, pitch, bearing)
2. Apply new style via `map.setStyle()`
3. Wait for `styledata` event
4. Restore camera state
5. Re-add route layers and waypoint markers
6. Fire custom `sourceswitched` event for main.js to catch

---

## Coordinate System
- **Projection:** WGS84 (EPSG:4326) — standard GPS
- **Route bounds:** lat -8.1398 to -8.1365, lon 112.5780 to 112.5850
- **Center:** ~-8.1381, 112.5817 (Kepanjen area, East Java)
- **Elevation range:** 337–345m ASL (very flat, ±8m)

---

## Performance Considerations
- `lineMetrics: true` on route source enables gradient lines (future enhancement)
- Route trace updated via `setData()` on GeoJSON source (most efficient method)
- MapLibre's WebGL renderer handles 60fps on mobile
- Track points: 36 — small enough for direct array manipulation
