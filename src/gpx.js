/**
 * gpx.js — GPX File Parser & GeoJSON Converter
 * Parses the route GPX and extracts tracks, waypoints with metadata
 */

/**
 * Fetch and parse the GPX file into structured GeoJSON + metadata
 * @param {string} url - Path to GPX file
 * @returns {Promise<{track: GeoJSON.Feature, waypoints: WaypointData[], totalDistance: number}>}
 */
export async function loadGPX(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Failed to load GPX: ${response.status}`);
  const text = await response.text();
  return parseGPX(text);
}

/**
 * Parse raw GPX XML string
 * @param {string} gpxText
 * @returns {{trackPoints: TrackPoint[], waypoints: WaypointData[], totalDistance: number, routeName: string}}
 */
export function parseGPX(gpxText) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(gpxText, 'application/xml');

  const parseError = doc.querySelector('parsererror');
  if (parseError) throw new Error('Invalid GPX XML');

  const routeName = doc.querySelector('metadata > name')?.textContent
    || doc.querySelector('trk > name')?.textContent
    || 'Rute Lari';

  // ── Parse Waypoints ──
  const wptEls = doc.querySelectorAll('wpt');
  const waypoints = [];

  wptEls.forEach((el) => {
    const lat = parseFloat(el.getAttribute('lat'));
    const lon = parseFloat(el.getAttribute('lon'));
    const name = el.querySelector('name')?.textContent?.trim() || '';
    const sym = el.querySelector('sym')?.textContent?.trim() || '';
    const type = el.querySelector('type')?.textContent?.trim() || 'via';
    const ele = parseFloat(el.querySelector('ele')?.textContent || '0');

    // Only include meaningful waypoints (skip generic via points)
    const isInteractive = isSpecialWaypoint(name, sym);
    const wpType = classifyWaypoint(name, sym, type);

    waypoints.push({
      lat,
      lon,
      name,
      sym,
      type: wpType,
      ele: isNaN(ele) ? 0 : ele,
      isInteractive,
      icon: getWaypointIcon(wpType),
      photo: getWaypointPhoto(name),
      label: getWaypointLabel(name, wpType),
      emoji: getWaypointEmoji(wpType),
    });
  });

  // ── Parse Track Points (use first segment with timestamps if available) ──
  const trackSegs = doc.querySelectorAll('trkseg');
  let trackPoints = [];
  let bestSeg = null;
  let bestCount = 0;

  trackSegs.forEach((seg) => {
    const pts = seg.querySelectorAll('trkpt');
    const hasTime = pts[0]?.querySelector('time') != null;
    // Prefer segment with timestamps and most points
    if (hasTime && pts.length > bestCount) {
      bestSeg = seg;
      bestCount = pts.length;
    }
  });

  // Fallback to first segment
  if (!bestSeg && trackSegs.length > 0) bestSeg = trackSegs[0];

  if (bestSeg) {
    const pts = bestSeg.querySelectorAll('trkpt');
    pts.forEach((pt, i) => {
      const lat = parseFloat(pt.getAttribute('lat'));
      const lon = parseFloat(pt.getAttribute('lon'));
      const ele = parseFloat(pt.querySelector('ele')?.textContent || '0');
      const timeStr = pt.querySelector('time')?.textContent;
      const time = timeStr ? new Date(timeStr).getTime() : i * 1000;

      if (!isNaN(lat) && !isNaN(lon)) {
        trackPoints.push({ lat, lon, ele: isNaN(ele) ? 0 : ele, time });
      }
    });
  }

  // ── Build GeoJSON LineString for the track ──
  const coordinates = trackPoints.map(p => [p.lon, p.lat, p.ele]);

  const trackGeoJSON = {
    type: 'Feature',
    geometry: {
      type: 'LineString',
      coordinates,
    },
    properties: { name: routeName },
  };

  // ── Calculate total distance using Turf ──
  let totalDistance = 0;
  if (window.turf && coordinates.length > 1) {
    try {
      totalDistance = turf.length(trackGeoJSON, { units: 'kilometers' });
    } catch (e) {
      totalDistance = estimateDistance(trackPoints);
    }
  } else {
    totalDistance = estimateDistance(trackPoints);
  }

  // ── Generate high-density resampled coordinates (~5m spacing) for smooth rendering ──
  let denseCoordinates = coordinates;
  if (window.turf && coordinates.length > 1) {
    try {
      const line = turf.lineString(coordinates.map(c => [c[0], c[1]]));
      const stepKm = 0.005; // 5 meters
      const dense = [];
      const numSteps = Math.ceil(totalDistance / stepKm);
      for (let i = 0; i <= numSteps; i++) {
        const d = Math.min(totalDistance, i * stepKm);
        const pt = turf.along(line, d, { units: 'kilometers' });
        const eleInterp = interpolateElevation(coordinates, d / totalDistance);
        dense.push([pt.geometry.coordinates[0], pt.geometry.coordinates[1], eleInterp]);
      }
      if (dense.length > 1) denseCoordinates = dense;
    } catch (e) {
      console.warn('Resampling dense coordinates failed:', e);
    }
  }

  // ── Compute cumulative distances matching denseCoordinates 1-to-1 ──
  const cumulativeDistances = [0];
  for (let i = 1; i < denseCoordinates.length; i++) {
    const d = haversine(
      denseCoordinates[i - 1][1], denseCoordinates[i - 1][0],
      denseCoordinates[i][1], denseCoordinates[i][0]
    );
    cumulativeDistances.push(cumulativeDistances[i - 1] + d);
  }

  // ── Snap waypoints to nearest dense coordinate ──
  waypoints.forEach((wp) => {
    let minDist = Infinity;
    let minIdx = 0;
    denseCoordinates.forEach((coord, i) => {
      const d = haversine(wp.lat, wp.lon, coord[1], coord[0]);
      if (d < minDist) { minDist = d; minIdx = i; }
    });
    wp.trackIndex = minIdx;
    wp.progress = denseCoordinates.length > 1
      ? cumulativeDistances[minIdx] / totalDistance
      : 0;
  });

  // Dense track GeoJSON feature for smooth map polylines
  const denseTrackGeoJSON = {
    type: 'Feature',
    geometry: {
      type: 'LineString',
      coordinates: denseCoordinates,
    },
    properties: { name: routeName },
  };

  return {
    trackPoints,
    coordinates: denseCoordinates, // use dense coordinates as primary
    rawCoordinates: coordinates,
    trackGeoJSON: denseTrackGeoJSON,
    waypoints,
    totalDistance,
    routeName,
    cumulativeDistances,
  };
}

function interpolateElevation(coords, progress) {
  if (!coords.length) return 340;
  const idx = progress * (coords.length - 1);
  const i = Math.floor(idx);
  const f = idx - i;
  const e1 = coords[i]?.[2] || 340;
  const e2 = coords[Math.min(i + 1, coords.length - 1)]?.[2] || 340;
  return e1 + (e2 - e1) * f;
}

// ── Helpers ──

function isSpecialWaypoint(name, sym) {
  const lname = name.toLowerCase();
  const lsym = sym.toLowerCase();
  return (
    lname.includes('pos minum') ||
    lname.includes('pos stempel') ||
    lname.includes('pos sedotan') ||
    lname === 'panggung/start' ||
    lname === 'destination' ||
    lsym.includes('drinking water') ||
    lsym.includes('alert') ||
    lsym.includes('flag, green') ||
    lsym.includes('flag, red')
  );
}

function classifyWaypoint(name, sym, type) {
  const lname = name.toLowerCase();
  const lsym = sym.toLowerCase();

  if (lname === 'panggung/start' || lsym.includes('flag, green') || type === 'start') return 'start';
  if (lname === 'destination' || lsym.includes('flag, red') || type === 'destination') return 'finish';
  if (lname.includes('pos minum')) return 'minum';
  if (lname.includes('pos stempel')) return 'stempel';
  if (lname.includes('pos sedotan')) return 'sedotan';
  if (lsym.includes('drinking water')) return 'minum';
  if (lsym.includes('alert')) return 'stempel';
  return 'via';
}

function getWaypointIcon(type) {
  switch (type) {
    case 'minum':
    case 'sedotan':
      return '/icons/icon-pos-minum.png';
    case 'stempel':
      return '/icons/icon-pos-stempel.png';
    default:
      return null;
  }
}

function getWaypointPhoto(name) {
  const lname = name.toLowerCase().trim();
  const photoMap = {
    'pos minum 1': '/360/pos minum 1.jpg',
    'pos minum 2': '/360/pos minum 2.jpg',
    'pos minum 3': '/360/pos minum 3.jpg',
    'pos stempel': '/360/pos stempel.jpg',
    'pos sedotan': '/360/pos sedotan.jpg',
  };
  return photoMap[lname] || null;
}

function getWaypointLabel(name, type) {
  const labels = {
    'panggung/start': 'Start / Panggung',
    'destination': 'Finish',
  };
  return labels[name.toLowerCase()] || name;
}

function getWaypointEmoji(type) {
  switch (type) {
    case 'start': return '🏁';
    case 'finish': return '🏆';
    case 'minum': return '💧';
    case 'sedotan': return '🧃';
    case 'stempel': return '📋';
    default: return '📍';
  }
}

/** Haversine distance in km */
function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2
    + Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function estimateDistance(pts) {
  let d = 0;
  for (let i = 1; i < pts.length; i++) {
    d += haversine(pts[i - 1].lat, pts[i - 1].lon, pts[i].lat, pts[i].lon);
  }
  return d;
}
