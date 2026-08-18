/**
 * map.js — MapLibre GL JS Setup & Map Source Management
 * Handles map initialization, tile source switching, 3D terrain, and route rendering
 */

// ── Map Tile Sources ──
export const MAP_SOURCES = {
  google: {
    label: 'Google Satelit + Alamat',
    style: {
      version: 8,
      sources: {
        'satellite': {
          type: 'raster',
          tiles: [
            'https://mt0.google.com/vt/lyrs=y&hl=id&x={x}&y={y}&z={z}&key=AIzaSyBludrxD_dFbDj1sZNIGjJVzGXGU1N_Kdw',
            'https://mt1.google.com/vt/lyrs=y&hl=id&x={x}&y={y}&z={z}&key=AIzaSyBludrxD_dFbDj1sZNIGjJVzGXGU1N_Kdw',
          ],
          tileSize: 256,
          attribution: '© Google Maps',
          maxzoom: 20,
        },
      },
      layers: [
        { id: 'satellite-layer', type: 'raster', source: 'satellite' },
      ],
      glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
    },
  },
  esri: {
    label: 'ESRI World Imagery',
    style: {
      version: 8,
      sources: {
        'satellite': {
          type: 'raster',
          tiles: [
            'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
          ],
          tileSize: 256,
          attribution: '© Esri',
          maxzoom: 19,
        },
      },
      layers: [
        { id: 'satellite-layer', type: 'raster', source: 'satellite' },
      ],
      glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
    },
  },
  osm: {
    label: 'OpenStreetMap',
    style: {
      version: 8,
      sources: {
        'osm': {
          type: 'raster',
          tiles: [
            'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
          ],
          tileSize: 256,
          attribution: '© OpenStreetMap contributors',
          maxzoom: 19,
        },
      },
      layers: [
        { id: 'osm-layer', type: 'raster', source: 'osm' },
      ],
      glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
    },
  },
};

// ── Default Map Center (computed from GPX bounds: ~Kepanjen, East Java) ──
const DEFAULT_CENTER = [112.5817, -8.1381];
const DEFAULT_ZOOM = 15;
const DEFAULT_PITCH = 50;
const DEFAULT_BEARING = 0;

let map = null;
let currentSource = 'google';
let routeLayersAdded = false;

/**
 * Initialize MapLibre GL map
 * @param {string} containerId
 * @param {'google'|'esri'|'osm'} source
 * @returns {Promise<maplibregl.Map>}
 */
export async function initMap(containerId, source = 'google') {
  currentSource = source;

  map = new maplibregl.Map({
    container: containerId,
    style: MAP_SOURCES[source].style,
    center: DEFAULT_CENTER,
    zoom: DEFAULT_ZOOM,
    pitch: DEFAULT_PITCH,
    bearing: DEFAULT_BEARING,
    antialias: true,
    maxPitch: 75,
    minZoom: 10,
    maxZoom: 20,
    attributionControl: true,
    fadeDuration: 100,
  });

  // Wait for style to load (don't wait for all tiles, just the style)
  await new Promise((resolve) => map.once('style.load', resolve));

  // ── Pre-render Waypoint Icons using HTML5 Canvas (Bypass MapLibre PBF fonts) ──
  const loadImages = async () => {
    const images = [
      { id: 'pin-default', emoji: '📍', color: '#6B7280' },
      { id: 'pin-minum', emoji: '💧', color: '#3B82F6' },
      { id: 'pin-stempel', emoji: '✔️', color: '#10B981' },
      { id: 'pin-sedotan', emoji: '🧃', color: '#8B5CF6' },
      { id: 'pin-start', emoji: '🏁', color: '#F59E0B' },
      { id: 'pin-finish', emoji: '🏆', color: '#EF4444' }
    ];

    for (const img of images) {
      if (map.hasImage(img.id)) {
        map.removeImage(img.id);
      }
      
      const size = 80;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');

      // Draw shadow
      ctx.shadowColor = 'rgba(0,0,0,0.4)';
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 4;
      
      // Draw pill/circle background
      ctx.beginPath();
      ctx.arc(size/2, size/2 - 4, 28, 0, Math.PI * 2);
      ctx.fillStyle = img.color;
      ctx.fill();
      
      ctx.shadowColor = 'transparent';

      // Draw white border
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();

      // Draw native emoji using browser font (NO PBF NEEDED)
      ctx.font = '28px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(img.emoji, size/2, size/2 - 2); // Slightly offset to perfectly center

      const imgData = ctx.getImageData(0, 0, size, size);
      map.addImage(img.id, imgData);
    }
  };

  await loadImages();
  map.on('style.load', loadImages);

  // Remove default controls (we have custom ones)
  // map.addControl(new maplibregl.NavigationControl(), 'top-right');

  return map;
}

/**
 * Get the current map instance
 */
export function getMap() {
  return map;
}

/**
 * Switch map tile source (Google → ESRI → OSM)
 * @param {'google'|'esri'|'osm'} source
 */
export async function switchMapSource(source) {
  if (!map || source === currentSource) return;
  currentSource = source;

  const center = map.getCenter();
  const zoom = map.getZoom();
  const pitch = map.getPitch();
  const bearing = map.getBearing();

  // Get current route data before switching
  const routeData = {
    trackGeoJSON: map.getSource('route') ? map.getSource('route')._data : null,
    waypoints: window._waypointData || [],
  };

  // Apply new style
  map.setStyle(MAP_SOURCES[source].style);

  await new Promise((resolve) => map.once('styledata', resolve));

  // Restore camera
  map.setCenter(center);
  map.setZoom(zoom);
  map.setPitch(pitch);
  map.setBearing(bearing);

  routeLayersAdded = false;

  // Re-add route layers
  if (routeData.trackGeoJSON) {
    addRouteLayers(routeData.trackGeoJSON);
  }

  // Fire event so waypoints can be re-added
  map.fire('sourceswitched', { waypoints: routeData.waypoints });
}

/**
 * Add route GeoJSON layers to map
 * @param {GeoJSON.Feature} trackGeoJSON
 */
export function addRouteLayers(trackGeoJSON) {
  if (!map) return;

  // Remove existing route layers if any
  ['route-glow', 'route-line', 'route-trace', 'route-trace-glow'].forEach(id => {
    if (map.getLayer(id)) map.removeLayer(id);
  });
  if (map.getSource('route')) map.removeSource('route');
  if (map.getSource('route-trace')) map.removeSource('route-trace');

  map.addSource('route', {
    type: 'geojson',
    data: trackGeoJSON
  });

  // Base glowing line underneath
  map.addLayer({
    id: 'route-glow',
    type: 'line',
    source: 'route',
    layout: {
      'line-join': 'round',
      'line-cap': 'round'
    },
    paint: {
      'line-color': 'rgba(255, 255, 255, 0.4)',
      'line-width': 10,
      'line-blur': 4
    }
  });

  // Solid base route line
  map.addLayer({
    id: 'route-line',
    type: 'line',
    source: 'route',
    layout: {
      'line-join': 'round',
      'line-cap': 'round'
    },
    paint: {
      'line-color': 'rgba(255, 255, 255, 0.8)',
      'line-width': 6
    }
  });

  // ── Animated trace (2D Line) ──
  const emptyData = { type: 'FeatureCollection', features: [] };

  map.addSource('route-trace', {
    type: 'geojson',
    data: emptyData
  });

  map.addLayer({
    id: 'route-trace',
    type: 'line',
    source: 'route-trace',
    layout: {
      'line-join': 'round',
      'line-cap': 'round'
    },
    paint: {
      'line-color': '#FC4C02',
      'line-width': 6
    }
  });

  // ── Avatar GeoJSON Layer ──
  if (map.getSource('avatar-source')) {
    map.removeLayer('avatar-core');
    map.removeLayer('avatar-halo');
    map.removeSource('avatar-source');
  }

  map.addSource('avatar-source', {
    type: 'geojson',
    data: emptyData
  });

  // Avatar Halo
  map.addLayer({
    id: 'avatar-halo',
    type: 'circle',
    source: 'avatar-source',
    paint: {
      'circle-radius': 14,
      'circle-color': '#FC4C02',
      'circle-opacity': 0,
      'circle-pitch-alignment': 'map'
    }
  });

  // Avatar Core Dot
  map.addLayer({
    id: 'avatar-core',
    type: 'circle',
    source: 'avatar-source',
    paint: {
      'circle-radius': 8,
      'circle-color': '#FC4C02',
      'circle-stroke-color': '#FFFFFF',
      'circle-stroke-width': 3,
      'circle-opacity': 0,
      'circle-stroke-opacity': 0,
      'circle-pitch-alignment': 'map'
    }
  });

  routeLayersAdded = true;
}

/**
 * Update the avatar GeoJSON layer coordinates and visibility
 * @param {number[]} coord - [lng, lat]
 * @param {boolean} isVisible 
 */
export function updateAvatarPosition(coord, isVisible = true) {
  if (!map || !routeLayersAdded) return;
    const src = map.getSource('avatar-source');
    if (src) {
      src.setData({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: coord },
        properties: {}
      });
    }

    if (map.getLayer('avatar-core')) {
      map.setPaintProperty('avatar-core', 'circle-opacity', isVisible ? 1 : 0);
      map.setPaintProperty('avatar-core', 'circle-stroke-opacity', isVisible ? 1 : 0);
    }
    if (map.getLayer('avatar-halo')) {
      map.setPaintProperty('avatar-halo', 'circle-opacity', isVisible ? 0.3 : 0);
    }
}

/**
 * Update the animated trace line up to a given index in the track, plus the exact sub-frame coordinate
 * @param {number[][]} allCoords - Full route coordinates array
 * @param {number} upToIndex - How many points to include
 * @param {number[]} [exactCurrentCoord] - Exact interpolated [lng, lat] coordinate at current sub-frame
 */
export function updateTraceLine(allCoords, upToIndex, exactCurrentCoord = null) {
  if (!map || !routeLayersAdded) return;
  const src = map.getSource('route-trace');
  if (!src) return;

  const lineCoords = allCoords.slice(0, upToIndex + 1);
  if (exactCurrentCoord && (lineCoords.length === 0 || 
      lineCoords[lineCoords.length - 1][0] !== exactCurrentCoord[0] ||
      lineCoords[lineCoords.length - 1][1] !== exactCurrentCoord[1])) {
    lineCoords.push(exactCurrentCoord);
  }

  if (lineCoords.length < 2) return;

  src.setData({
    type: 'Feature',
    geometry: {
      type: 'LineString',
      coordinates: lineCoords,
    },
    properties: {},
  });
}

/**
 * Smoothly fly camera to follow the avatar position
 * @param {number} lng
 * @param {number} lat
 * @param {number} bearing - heading direction in degrees
 * @param {boolean} animate
 */
export function followCamera(lng, lat, bearing, animate = true) {
  if (!map) return;
  const target = {
    center: [lng, lat],
    zoom: 17.8,
    pitch: 58,
    bearing: bearing,
  };
  if (animate) {
    map.easeTo({ ...target, duration: 300, easing: (t) => 1 - Math.pow(1 - t, 3) });
  } else {
    map.jumpTo(target);
  }
}

/**
 * Fly camera from overview down to 300m elevation close-up view when play begins
 * @param {number[]} center [lng, lat]
 * @param {number} bearing
 */
export function flyToStartZoom(center, bearing = 0) {
  if (!map) return Promise.resolve();
  return new Promise((resolve) => {
    map.flyTo({
      center,
      zoom: 17.8,
      pitch: 58,
      bearing,
      duration: 1300,
      easing: (t) => 1 - Math.pow(1 - t, 3),
    });
    setTimeout(resolve, 1300);
  });
}

/**
 * Fit map to show entire route
 * @param {number[][]} coordinates
 */
export function fitRouteToView(coordinates) {
  if (!map || coordinates.length < 2) return;

  let minLng = Infinity, maxLng = -Infinity, minLat = Infinity, maxLat = -Infinity;
  coordinates.forEach(([lng, lat]) => {
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  });

  map.fitBounds(
    [[minLng, minLat], [maxLng, maxLat]],
    {
      padding: { top: 130, bottom: 230, left: 30, right: 30 },
      pitch: 30,
      bearing: 0,
      duration: 1800,
      easing: (t) => t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t,
    }
  );
}

/**
 * Compute bearing between two coordinates
 * @param {number[]} from [lng, lat]
 * @param {number[]} to [lng, lat]
 * @returns {number} bearing in degrees
 */
export function computeBearing(from, to) {
  const [lng1, lat1] = from.map(v => v * Math.PI / 180);
  const [lng2, lat2] = to.map(v => v * Math.PI / 180);
  const dLng = lng2 - lng1;
  const x = Math.sin(dLng) * Math.cos(lat2);
  const y = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return ((Math.atan2(x, y) * 180 / Math.PI) + 360) % 360;
}
