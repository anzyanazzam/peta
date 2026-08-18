# 01 — Asset Analysis & Data Correlation

## Date: 2026-08-18

---

## Assets Found

### 📁 `./360/` — Equirectangular 360° Photos (5 files)

| Filename | Size | Description |
|---|---|---|
| `pos minum 1.jpg` | 1.06 MB | Road-level residential street scene |
| `pos minum 2.jpg` | 1.18 MB | Main road with Mobil gas station visible |
| `pos minum 3.jpg` | 1.20 MB | Residential street, gate arch "Go-Sido Rukun" |
| `pos sedotan.jpg` | 1.34 MB | Brick-paved lane with power tower |
| `pos stempel.jpg` | 1.05 MB | Residential narrow lane, ripik mpe billboard |

All images confirmed as **equirectangular panoramas** — correct 2:1 aspect ratio format compatible with Pannellum and Photo-Sphere-Viewer.

### 📁 `./icon pin/` — Custom Map Marker Icons (2 files)

| Filename | Size | Style | Use Case |
|---|---|---|---|
| `icon pos minum.png` | 79.5 KB | Red map pin with blue water drop | Drink water stations (pos minum) |
| `icon pos stempel.png` | 111 KB | Red map pin with stamp illustration | Stamp checkpoints (pos stempel) |

Both icons are **500×500px PNG** with transparent backgrounds — ready for MapLibre GL JS custom markers.

### 📄 GPX File: `panggung_start - Kepanjen (1).gpx`

**Route:** panggung/start → Kepanjen, Indonesia  
**Created:** 2026-08-18 via gpx.studio / kurviger.com  
**Coordinate system:** WGS84  
**Location:** Kepanjen area, East Java, Indonesia (~-8.138°, 112.584°)

---

## GPX Waypoint Analysis

| Waypoint Name | Latitude | Longitude | Symbol | Type | 360° Photo | Icon |
|---|---|---|---|---|---|---|
| panggung/start | -8.138259 | 112.584689 | Flag, Green | start | — | Start flag (custom) |
| Via Point 1 | -8.137177 | 112.584903 | Flag, Blue | via | — | None (routing only) |
| **pos minum 1** | -8.136493 | 112.578993 | Drinking Water | via | `pos minum 1.jpg` | `icon pos minum.png` |
| Via Point 3 | -8.136389 | 112.578318 | Flag, Blue | via | — | None (routing only) |
| Via Point 4 | -8.138208 | 112.579017 | Flag, Blue | via | — | None (routing only) |
| **pos minum 2** | -8.138991 | 112.580993 | Drinking Water | via | `pos minum 2.jpg` | `icon pos minum.png` |
| **pos stempel** | -8.139027 | 112.584514 | Alert | via | `pos stempel.jpg` | `icon pos stempel.png` |
| **pos minum 3** | -8.138528 | 112.584593 | Drinking Water | via | `pos minum 3.jpg` | `icon pos minum.png` |
| **pos sedotan** | -8.138308 | 112.583924 | Alert | via | `pos sedotan.jpg` | `icon pos minum.png` (decided: same as minum) |
| Via Point 9 | -8.137186 | 112.584034 | Flag, Blue | via | — | None |
| Via Point 10 | -8.137159 | 112.584952 | Flag, Blue | via | — | None |
| Destination | -8.138155 | 112.584702 | Flag, Red | destination | — | Finish flag (custom) |

**Interactive Waypoints (with 360° photos):** 5  
**Routing-only waypoints (no photo):** 7 (shown as simple dots or hidden)

---

## Track Segment Analysis

- **Track Segment 1 (detailed):** 36 track points with timestamps and elevations
  - Start: 2026-08-18T02:05:28Z
  - End: 2026-08-18T02:10:32Z  
  - Duration: ~5 minutes
  - Elevation range: ~337–345m ASL (flat terrain)
  
- **Track Segment 2 (simplified):** 12 track points (simplified route line — used for overview)

**Strategy:** Use Track Segment 1 (with timestamps) as the primary playback animation track.

---

## Correlation Mapping (Final)

```
GPX Waypoint "pos minum 1"  ─── 360/pos minum 1.jpg  ─── icon pin/icon pos minum.png
GPX Waypoint "pos minum 2"  ─── 360/pos minum 2.jpg  ─── icon pin/icon pos minum.png
GPX Waypoint "pos minum 3"  ─── 360/pos minum 3.jpg  ─── icon pin/icon pos minum.png
GPX Waypoint "pos sedotan"  ─── 360/pos sedotan.jpg  ─── icon pin/icon pos minum.png (shared)
GPX Waypoint "pos stempel"  ─── 360/pos stempel.jpg  ─── icon pin/icon pos stempel.png
```

---

## Key Technical Decisions

1. **GPX Parser:** Use `togeojson` (CDN) — lightweight, handles both waypoints and tracks
2. **Map Engine:** MapLibre GL JS v4 — open source, 3D terrain, custom styles
3. **Satellite Tiles:** Google Maps Satellite (primary) → ESRI World Imagery (fallback) → OpenStreetMap (offline fallback)
4. **360° Viewer:** Pannellum (CDN) — most mature, best equirectangular support, mobile touch support
5. **Animation:** Turf.js for `along()` interpolation + requestAnimationFrame loop
6. **Build:** Vite project (for Vercel deployment), TypeScript optional, Vanilla JS
