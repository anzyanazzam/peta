# 02 — Project Setup Strategy

## Date: 2026-08-18

---

## Project Structure

```
web peta/
├── 360/                          # Source 360° panoramas (kept as-is)
│   ├── pos minum 1.jpg
│   ├── pos minum 2.jpg
│   ├── pos minum 3.jpg
│   ├── pos sedotan.jpg
│   └── pos stempel.jpg
├── icon pin/                     # Source map marker icons (kept as-is)
│   ├── icon pos minum.png
│   └── icon pos stempel.png
├── panggung_start - Kepanjen (1).gpx
├── logs/                         # Development logs
│   ├── 01-asset-analysis.md
│   ├── 02-project-setup.md      ← this file
│   ├── 03-map-gpx-logic.md
│   ├── 04-animation-logic.md
│   └── 05-ui-and-360.md
├── public/                       # Vite static assets
│   ├── 360/                      # Copied from ./360/
│   ├── icons/                    # Copied from ./icon pin/
│   └── data/
│       └── route.gpx             # Copied GPX
├── src/
│   ├── main.js                   # App entry point
│   ├── map.js                    # MapLibre GL JS setup
│   ├── gpx.js                    # GPX parsing & GeoJSON conversion
│   ├── animation.js              # Route playback animation
│   ├── waypoints.js              # Waypoint markers & interaction
│   ├── panorama.js               # Pannellum 360° viewer
│   ├── ui.js                     # UI controls & mobile handling
│   └── style.css                 # Global styles
├── index.html                    # Vite entry HTML
├── package.json
├── vite.config.js
└── vercel.json                   # Vercel deployment config
```

## Tech Stack Decisions

### Build Tool
- **Vite** — fastest dev server, ESM-native, excellent Vercel support
- `npm create vite@latest . -- --template vanilla`

### CDN Libraries (loaded via index.html for reliability)
- **MapLibre GL JS v4.x** — `https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js`
- **Pannellum 2.5.6** — `https://cdn.jsdelivr.net/npm/pannellum@2.5.6/build/pannellum.js`
- **Turf.js v6** — `https://unpkg.com/@turf/turf@6/turf.min.js`
- **togeojson** — parsed inline, included via npm

### Map Configuration
- **Primary:** Google Maps Satellite via MapLibre raster tiles
  - URL: `https://mt1.google.com/vt/lyrs=s&x={x}&y={y}&z={z}`
  - Key: AIzaSyBludrxD_dFbDj1sZNIGjJVzGXGU1N_Kdw
- **Fallback 1:** ESRI World Imagery (no key needed)
  - URL: `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}`
- **Fallback 2:** OpenStreetMap
  - URL: `https://tile.openstreetmap.org/{z}/{x}/{y}.png`

### 3D Terrain
- MapLibre terrain using Maptiler DEM tiles or ESRI elevation
- Pitch: 50°, Bearing: dynamic (follows route heading)

## UI Design System

### Color Palette
- **Primary:** Strava Orange `#FC4C02`
- **Primary Dark:** `#D44000`
- **Secondary:** White `#FFFFFF`
- **Surface:** `rgba(255,255,255,0.92)` (glassmorphic)
- **Text Primary:** `#1A1A1A`
- **Text Secondary:** `#6B7280`
- **Success/Start:** `#22C55E`
- **Danger/End:** `#EF4444`
- **Route Line:** `#FC4C02` with glow effect

### Typography
- **Font:** 'Plus Jakarta Sans' from Google Fonts (modern, sporty)
- Fallback: 'Inter', system-ui, sans-serif

### Mobile Breakpoints
- Mobile: < 640px (primary target)
- Tablet: 640px - 1024px
- Desktop: > 1024px

## Vercel Config
```json
{
  "buildCommand": "npm run build",
  "outputDirectory": "dist",
  "framework": "vite"
}
```

## Key UX Decisions
1. Full-viewport map as primary canvas
2. Floating header with event name "Peta Rute Lari"
3. Bottom glassmorphic control dock for playback
4. Safe-area insets for iOS notch support
5. 360° viewer: full-screen overlay with fade transition
6. Map source switcher: floating top-right button
7. No map attribution overlap with controls (custom positioning)
