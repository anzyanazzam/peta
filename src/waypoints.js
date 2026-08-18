/**
 * waypoints.js — Map Marker & Waypoint Management v2
 * Uses coolicons font — no emojis
 * Fixed marker anchor offsets
 */

import { getMap } from './map.js';
import { triggerPanoramaWithZoom } from './panorama.js';

let markers = [];
let popups = [];

const TYPE_LABELS = {
  minum: 'Pos Minum',
  sedotan: 'Pos Sedotan',
  stempel: 'Pos Stempel',
  start: 'Start',
  finish: 'Finish',
};

const TYPE_ICONS = {
  minum: 'ci-Water_Drop',
  sedotan: 'ci-Water_Drop',
  stempel: 'ci-Check',
  start: 'ci-Flag',
  finish: 'ci-Star',
};

let mapClickListenerAdded = false;

export function addWaypointMarkers(waypoints) {
  const map = getMap();
  if (!map) return;
  
  clearMarkers();

  const features = waypoints.map(wp => {
    let icon = 'pin-default';
    if (wp.type === 'minum' || wp.type === 'sedotan') icon = 'pin-minum';
    else if (wp.type === 'stempel') icon = 'pin-stempel';
    else if (wp.type === 'start') icon = 'pin-start';
    else if (wp.type === 'finish') icon = 'pin-finish';

    return {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [wp.snappedLon || wp.lon, wp.snappedLat || wp.lat] },
      properties: {
        name: wp.name,
        type: wp.type,
        label: wp.label,
        photo: wp.photo || '',
        icon: icon,
        lon: wp.lon,
        lat: wp.lat,
        isInteractive: wp.isInteractive
      }
    };
  });

  const geojson = { type: 'FeatureCollection', features };

  if (map.getLayer('waypoints-via-layer')) map.removeLayer('waypoints-via-layer');
  if (map.getLayer('waypoints-layer')) map.removeLayer('waypoints-layer');
  if (map.getLayer('waypoints-bg-layer')) map.removeLayer('waypoints-bg-layer');
  if (map.getLayer('waypoints-emoji-layer')) map.removeLayer('waypoints-emoji-layer');
  if (map.getSource('waypoints-source')) map.removeSource('waypoints-source');

  map.addSource('waypoints-source', {
    type: 'geojson',
    data: geojson
  });

  // Use a SINGLE symbol layer that ONLY calls pre-rendered Canvas icons.
  // We completely omit 'text-field' so MapLibre NEVER attempts to download dead PBF fonts.
  map.addLayer({
    id: 'waypoints-layer',
    type: 'symbol',
    source: 'waypoints-source',
    filter: ['!=', ['get', 'type'], 'via'],
    layout: {
      'icon-image': ['get', 'icon'], // Links to 'pin-minum', 'pin-stempel', etc.
      'icon-size': 0.6,
      'icon-anchor': 'bottom',
      'icon-pitch-alignment': 'map',
      'icon-rotation-alignment': 'viewport',
      'icon-keep-upright': true,
      'icon-allow-overlap': true,
      'icon-ignore-placement': true
    }
  });

  if (!mapClickListenerAdded) {
    // We no longer need click on the canvas layer because the popups are permanently open and have their own buttons.
    map.on('mouseenter', 'waypoints-layer', () => {
      map.getCanvas().style.cursor = 'pointer';
    });
    map.on('mouseleave', 'waypoints-layer', () => {
      map.getCanvas().style.cursor = '';
    });
    mapClickListenerAdded = true;
  }

  // Automatically open popups for all interactive waypoints
  setTimeout(() => {
    waypoints.forEach(wp => {
      if (wp.type !== 'via') {
        createPermanentPopup(wp, map);
      }
    });
  }, 100);
}

function createPermanentPopup(wp, map) {
  const popup = new maplibregl.Popup({
    offset: [0, -45],
    closeButton: false,
    closeOnClick: false, // Make it permanent
    maxWidth: '220px',
    className: 'permanent-popup'
  });

  popup
    .setLngLat([wp.lon, wp.lat])
    .setHTML(`
      <div class="popup-card" style="padding: 8px 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.15);">
        <div class="popup-type" style="font-size: 10px; opacity: 0.8; margin-bottom: 2px;">${TYPE_LABELS[wp.type] || wp.type}</div>
        <div class="popup-name" style="font-size: 13px; margin-bottom: ${wp.photo ? '6px' : '0'};">
          ${wp.label}
        </div>
        ${wp.photo
          ? `<button class="popup-open-btn" data-popup-wp="${encodeURIComponent(wp.name)}" style="padding: 6px 10px; font-size: 11px; width: 100%;">
               <i class="ci-Camera"></i> 360°
             </button>`
          : ``
        }
      </div>
    `)
    .addTo(map);

  popups.push(popup);

  if (wp.photo) {
    setTimeout(() => {
      const btn = popup.getElement().querySelector(`[data-popup-wp="${encodeURIComponent(wp.name)}"]`);
      if (btn) {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          triggerPanoramaWithZoom(wp, false);
        });
      }
    }, 50);
  }
}

export function clearMarkers() {
  popups.forEach(p => p.remove());
  popups = [];
}

export function showWaypointPopup(wp, map) {
  // We no longer trigger temporary popups as they are permanently open.
  // We just ease the camera to the waypoint.
  map.easeTo({
    center: [wp.lon, wp.lat],
    zoom: 15.5,
    duration: 600,
    easing: (t) => 1 - Math.pow(1 - t, 3),
  });
}
