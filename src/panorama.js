/**
 * panorama.js — Pannellum 360° Viewer v2
 *
 * KEY FEATURES:
 * - Full-screen overlay with smooth fade
 * - "Lanjutkan Rute" button shown when auto-triggered by animation
 * - Coolicons throughout (no emojis)
 * - Gyroscope support with iOS permission flow
 */

import { play, setAvatarVisible } from './animation.js';
import { setPlayingState } from './ui.js';
import { getMap } from './map.js';

let viewer = null;
let gyroEnabled = false;
let isAutoTriggered = false;   // true when triggered by animation (not manual click)

const overlay = document.getElementById('panorama-overlay');
const container = document.getElementById('pannellum-container');
const closeBtn = document.getElementById('pano-close-btn');
const titleEl = document.getElementById('pano-title');
const panoIconCi = document.getElementById('pano-icon-ci');
const coordsEl = document.getElementById('pano-coords');
const gyroBtn = document.getElementById('pano-gyro-btn');
const resumeBtn = document.getElementById('pano-resume-btn');

const TYPE_ICON_CLASS = {
  minum: 'ci-Water_Drop',
  sedotan: 'ci-Water_Drop',
  stempel: 'ci-Check',
  start: 'ci-Flag',
  finish: 'ci-Star',
  default: 'ci-Map_Pin',
};

/**
 * Trigger panorama opening with 1.0s dwell pause at waypoint, followed by slow smooth camera zoom-in
 * @param {WaypointData} wp
 * @param {boolean} autoTriggered
 */
export function triggerPanoramaWithZoom(wp, autoTriggered = false) {
  // 1. Dwell / stay still at waypoint for 1.0 second with avatar dot visible
  setAvatarVisible(true);

  setTimeout(() => {
    // 2. Fade out avatar dot as zoom begins
    setAvatarVisible(false);

    // 3. Slow, buttery smooth camera flyTo zoom-in to waypoint (2.0s duration)
    const map = getMap();
    if (map) {
      map.flyTo({
        center: [wp.snappedLon || wp.lon, wp.snappedLat || wp.lat],
        zoom: 18.5,
        pitch: 62,
        duration: 2000,
        easing: (t) => t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t, // smooth ease-in-out
      });
    }

    // 4. Open full-screen 360 panorama overlay slowly as zoom completes
    setTimeout(() => {
      openPanorama(wp, autoTriggered);
    }, 1900);

  }, 1000); // 1.0 second pause at waypoint
}

/**
 * Open the 360° panorama viewer
 * @param {WaypointData} wp - waypoint data
 * @param {boolean} autoTriggered - true if triggered by animation crossing
 */
export function openPanorama(wp, autoTriggered = false) {
  if (!wp.photo) return;

  isAutoTriggered = autoTriggered;
  setAvatarVisible(false); // ensure avatar dot is hidden while in 360

  // Update header info
  titleEl.textContent = wp.label;
  const iconClass = TYPE_ICON_CLASS[wp.type] || TYPE_ICON_CLASS.default;
  panoIconCi.className = `pano-icon-ci ${iconClass}`;

  coordsEl.textContent =
    `${Math.abs(wp.lat).toFixed(6)}°${wp.lat < 0 ? 'S' : 'N'} · ${Math.abs(wp.lon).toFixed(6)}°${wp.lon > 0 ? 'E' : 'W'}`;

  // Show/hide resume button based on trigger type
  if (autoTriggered) {
    resumeBtn.removeAttribute('hidden');
  } else {
    resumeBtn.setAttribute('hidden', '');
  }

  // Show overlay
  overlay.removeAttribute('hidden');
  overlay.classList.remove('pano-leaving');
  overlay.classList.add('pano-entering');

  // Remove the entering class after animation completes
  setTimeout(() => overlay.classList.remove('pano-entering'), 500);

  // Prevent body interactions
  document.body.style.overflow = 'hidden';

  // Destroy any previous viewer
  destroyViewer();

  // Slight delay to let overlay render fully before Pannellum init
  setTimeout(() => initViewer(wp), 150);
}

/**
 * Close the panorama overlay
 * @param {boolean} resumeAfter - if true, resumes animation playback after close
 */
export function closePanorama(resumeAfter = false) {
  overlay.classList.add('pano-leaving');

  setTimeout(() => {
    overlay.setAttribute('hidden', '');
    overlay.classList.remove('pano-leaving', 'pano-entering');
    document.body.style.overflow = '';
    destroyViewer();

    // Restore avatar dot visibility
    setAvatarVisible(true);

    // Zoom camera back out to 300m elevation close-up view
    const map = getMap();
    if (map) {
      map.easeTo({
        zoom: 17.8,
        pitch: 58,
        duration: 1200,
        easing: (t) => 1 - Math.pow(1 - t, 3),
      });
    }

    if (resumeAfter) {
      play();
      setPlayingState(true);
    }
  }, 350);
}

/**
 * Initialize Pannellum viewer
 */
function initViewer(wp) {
  if (typeof pannellum === 'undefined') {
    console.error('Pannellum not loaded');
    showPanoError(wp.photo);
    return;
  }

  container.innerHTML = '';

  try {
    viewer = pannellum.viewer(container, {
      type: 'equirectangular',
      panorama: wp.photo,
      autoLoad: true,
      autoRotate: -1.5,
      autoRotateInactivityDelay: 3000,
      friction: 0.4,
      hfov: 100,
      minHfov: 50,
      maxHfov: 120,
      pitch: 0,
      yaw: 0,
      compass: false,
      showControls: false,
      uiText: {
        loadButtonLabel: 'Ketuk untuk memuat',
        loadingLabel: 'Memuat panorama…',
      },
      onLoad: () => console.log('Panorama loaded:', wp.label),
      onError: (err) => {
        console.error('Pannellum error:', err);
        showPanoError(wp.photo);
      },
    });
  } catch (e) {
    console.error('Pannellum init failed:', e);
    showPanoError(wp.photo);
  }
}

function showPanoError(photoUrl) {
  container.innerHTML = `
    <div style="
      display:flex;flex-direction:column;align-items:center;justify-content:center;
      height:100%;color:white;gap:16px;text-align:center;padding:32px;background:#111;
    ">
      <i class="ci-Stop_Circle" style="font-size:48px;color:#EF4444"></i>
      <div style="font-size:18px;font-weight:700">Gagal memuat panorama</div>
      <div style="font-size:12px;opacity:0.6">${photoUrl}</div>
      <img src="${photoUrl}" alt="Panorama"
        style="max-width:100%;max-height:55vh;object-fit:contain;border-radius:12px;margin-top:8px;"
        onerror="this.style.display='none'"
      />
    </div>
  `;
}

function destroyViewer() {
  if (viewer) {
    try { viewer.destroy(); } catch (e) {}
    viewer = null;
  }
  if (gyroEnabled) disableGyro();
  container.innerHTML = '';
}

// ── Gyroscope ──

export function toggleGyro() {
  if (!viewer) return;
  gyroEnabled ? disableGyro() : enableGyro();
}

function enableGyro() {
  if (typeof DeviceOrientationEvent !== 'undefined'
    && typeof DeviceOrientationEvent.requestPermission === 'function') {
    DeviceOrientationEvent.requestPermission()
      .then((state) => {
        if (state === 'granted') startGyro();
        else alert('Izin giroskop ditolak. Aktifkan di Pengaturan > Safari > Sensor Gerak.');
      })
      .catch(console.error);
  } else {
    startGyro();
  }
}

function startGyro() {
  gyroEnabled = true;
  gyroBtn.classList.add('active');
  gyroBtn.innerHTML = `<i class="ci-Compass"></i> Giroskop <i class="ci-Check" style="font-size:12px"></i>`;
  window.addEventListener('deviceorientation', onDeviceOrientation, true);
}

function disableGyro() {
  gyroEnabled = false;
  gyroBtn.classList.remove('active');
  gyroBtn.innerHTML = `<i class="ci-Compass"></i> Giroskop`;
  window.removeEventListener('deviceorientation', onDeviceOrientation, true);
}

let lastAlpha = null;
function onDeviceOrientation(event) {
  if (!viewer || event.alpha == null) return;
  const yaw = event.alpha - 180;
  const pitch = Math.max(-90, Math.min(90, event.beta - 90));
  try {
    if (lastAlpha !== null) {
      const delta = ((yaw - lastAlpha + 540) % 360) - 180;
      viewer.setYaw(viewer.getYaw() + delta);
    }
    viewer.setPitch(-pitch);
    lastAlpha = yaw;
  } catch (e) {}
}

// ── Event Listeners ──

// Close button → just close, no resume
closeBtn.addEventListener('click', () => closePanorama(false));

// Resume button → close AND resume animation
resumeBtn.addEventListener('click', () => closePanorama(true));

gyroBtn.addEventListener('click', toggleGyro);

// Escape key
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !overlay.hasAttribute('hidden')) {
    closePanorama(false);
  }
});
