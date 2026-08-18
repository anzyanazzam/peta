/**
 * animation.js — Route Playback Animation Engine v2
 *
 * KEY BEHAVIORS:
 * 1. Avatar (dot) moves ahead on the FULL invisible route immediately
 * 2. Trace line grows BEHIND the avatar (with slight lag)
 * 3. Slower speed: 60s total at 1×
 * 4. Auto-pause + trigger panorama when crossing a waypoint
 * 5. Camera: zoom 15, pitch 35°, smooth bearing follow
 */

import { getMap, updateTraceLine, followCamera, flyToStartZoom, computeBearing, updateAvatarPosition } from './map.js';

// ── State ──
let state = {
  isPlaying: false,
  progress: 0,           // 0..1 — avatar position
  traceProgress: 0,      // 0..1 — visible trace lags slightly behind avatar
  speed: 1,
  rafId: null,
  lastTimestamp: null,
  trackPoints: [],
  totalDistance: 0,
  cumulativeDistances: [],
  turfLine: null,
  coordinates: [],
  onProgressUpdate: null,
  onComplete: null,
  onWaypointReached: null,
  cameraFollow: true,
  lastBearing: 0,
  passedWaypoints: new Set(),  // track which waypoints have been triggered
  waypoints: [],
  avatarVisible: false,
};

const SPEED_STEPS = [1, 2, 4, 8];
const ANIMATION_DURATION_MS = 120000; // 120s at 1× speed (2 minutes for 2.5km)

/**
 * Initialize the animation engine
 */
export function initAnimation(gpxData, callbacks = {}) {
  const { trackPoints, coordinates, totalDistance, cumulativeDistances, waypoints } = gpxData;

  state.trackPoints = trackPoints;
  state.coordinates = coordinates;
  state.totalDistance = totalDistance;
  state.cumulativeDistances = cumulativeDistances;
  state.waypoints = waypoints || [];
  state.onProgressUpdate = callbacks.onProgressUpdate || (() => {});
  state.onComplete = callbacks.onComplete || (() => {});
  state.onWaypointReached = callbacks.onWaypointReached || null;
  state.progress = 0;
  state.traceProgress = 0;
  state.isPlaying = false;
  state.passedWaypoints = new Set();
  state.avatarVisible = true;

  if (window.turf && coordinates.length > 1) {
    state.turfLine = turf.lineString(coordinates.map(([lng, lat]) => [lng, lat]));
  }

  if (coordinates.length > 0) {
    updateAvatarPosition(coordinates[0], true);
  }
}

export async function play() {
  if (state.isPlaying) return;
  state.isPlaying = true;
  state.lastTimestamp = null;
  setAvatarVisible(true);

  if (state.progress >= 1) {
    state.progress = 0;
    state.traceProgress = 0;
    state.passedWaypoints = new Set();
  }

  // If playing from start (progress < 0.02), fly camera down from overview to close-up ~300m view first!
  if (state.progress < 0.02 && state.coordinates.length > 0) {
    const startCoord = state.coordinates[0];
    await flyToStartZoom(startCoord, state.lastBearing);
  }

  if (state.isPlaying) {
    requestAnimationFrame(animationLoop);
  }
}

export function pause() {
  state.isPlaying = false;
  if (state.rafId) { cancelAnimationFrame(state.rafId); state.rafId = null; }
  state.lastTimestamp = null;
}

export function restart() {
  pause();
  state.passedWaypoints = new Set();
  setProgress(0);
}

export function cycleSpeed() {
  const idx = SPEED_STEPS.indexOf(state.speed);
  state.speed = SPEED_STEPS[(idx + 1) % SPEED_STEPS.length];
  return state.speed;
}

export function stepForward() { setProgress(Math.min(1, state.progress + 0.04)); }
export function stepBackward() { setProgress(Math.max(0, state.progress - 0.04)); }

export function setProgress(progress) {
  state.progress = Math.max(0, Math.min(1, progress));
  state.traceProgress = state.progress;
  setAvatarVisible(true);
  updateFrame(state.progress, state.traceProgress);
}

export function getProgress() { return state.progress; }
export function getSpeed() { return state.speed; }
export function setCameraFollow(enabled) { state.cameraFollow = enabled; }
export function isPlaying() { return state.isPlaying; }

/**
 * Show or hide the avatar dot marker
 * @param {boolean} visible
 */
export function setAvatarVisible(visible) {
  state.avatarVisible = visible;
  if (state.coordinates.length > 0) {
    const avatarDist = state.progress * state.totalDistance;
    const avatarCoord = interpolateAlong(avatarDist);
    updateAvatarPosition(avatarCoord, visible);
  }
}

// ── Animation Loop ──

function animationLoop(timestamp) {
  if (!state.isPlaying) return;

  if (state.lastTimestamp === null) state.lastTimestamp = timestamp;
  const elapsed = timestamp - state.lastTimestamp;
  state.lastTimestamp = timestamp;

  const totalMs = ANIMATION_DURATION_MS / state.speed;
  const delta = elapsed / totalMs;

  // Avatar moves forward
  state.progress = Math.min(1, state.progress + delta);
  // Trace is perfectly synchronized with avatar (no lag)
  state.traceProgress = state.progress;

  updateFrame(state.progress, state.traceProgress);
  checkWaypointTrigger(state.progress);

  if (state.progress >= 1) {
    state.isPlaying = false;
    state.traceProgress = 1;
    updateTraceLine(state.coordinates, state.coordinates.length - 1, state.coordinates[state.coordinates.length - 1]);
    state.onComplete();
    return;
  }

  state.rafId = requestAnimationFrame(animationLoop);
}

/**
 * Core frame update:
 * - avatarCoord = position at `avatarProgress`
 * - trace drawn up to `traceProgress` with exact sub-frame coordinate
 */
function updateFrame(avatarProgress, traceProgress) {
  if (state.coordinates.length < 2) return;

  const { coordinates, totalDistance } = state;

  // ── Avatar position ──
  const avatarDist = avatarProgress * totalDistance;
  const avatarCoord = interpolateAlong(avatarDist);

  // ── Bearing (smooth) ──
  let bearing = state.lastBearing;
  if (avatarProgress > 0.01 && avatarProgress < 0.98 && window.turf && state.turfLine) {
    try {
      const backDist = Math.max(0, avatarDist - 0.02);
      const fwdDist = Math.min(totalDistance, avatarDist + 0.02);
      const ptBack = turf.along(state.turfLine, backDist, { units: 'kilometers' });
      const ptFwd = turf.along(state.turfLine, fwdDist, { units: 'kilometers' });
      bearing = computeBearing(ptBack.geometry.coordinates, ptFwd.geometry.coordinates);
    } catch (e) {}
  }

  // Smooth bearing with damping
  const bearingDelta = ((bearing - state.lastBearing + 540) % 360) - 180;
  state.lastBearing = state.lastBearing + bearingDelta * 0.12;

  // ── Move avatar dot ──
  updateAvatarPosition(avatarCoord, state.avatarVisible);

  // ── Update trace line (synchronized exactly to avatarCoord) ──
  const traceDistKm = traceProgress * totalDistance;
  const tracePointIdx = findNearestPointIdx(traceDistKm);
  updateTraceLine(coordinates, tracePointIdx, avatarCoord);

  // ── Camera follow: zoom 15, pitch 35° ──
  if (state.cameraFollow) {
    followCamera(avatarCoord[0], avatarCoord[1], state.lastBearing, true);
  }

  // ── Elapsed time ──
  const elapsedSec = getElapsedTime(avatarProgress);
  const nearestPtIdx = findNearestPointIdx(avatarDist);

  state.onProgressUpdate(avatarProgress, avatarCoord, elapsedSec, nearestPtIdx);
}

/**
 * Check if avatar has crossed a waypoint — trigger panorama auto-pause
 */
function checkWaypointTrigger(progress) {
  if (!state.onWaypointReached) return;

  for (const wp of state.waypoints) {
    if (!wp.isInteractive || !wp.photo) continue;
    if (state.passedWaypoints.has(wp.name)) continue;

    // Trigger zone: within 2% of route progress from this waypoint
    const dist = Math.abs(wp.progress - progress);
    if (dist < 0.02) {
      state.passedWaypoints.add(wp.name);
      state.onWaypointReached(wp);
      return; // Only trigger one at a time
    }
  }
}

/**
 * Smooth interpolation using Turf.along or linear fallback
 */
function interpolateAlong(distKm) {
  if (window.turf && state.turfLine) {
    try {
      const pt = turf.along(state.turfLine, distKm, { units: 'kilometers' });
      return pt.geometry.coordinates;
    } catch (e) {}
  }
  return interpolateLinear(distKm / state.totalDistance);
}

function interpolateLinear(progress) {
  const { coordinates } = state;
  const t = progress * (coordinates.length - 1);
  const i = Math.floor(t);
  const f = t - i;
  const a = coordinates[Math.min(i, coordinates.length - 1)];
  const b = coordinates[Math.min(i + 1, coordinates.length - 1)];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
}

function findNearestPointIdx(targetDistKm) {
  const { cumulativeDistances } = state;
  let lo = 0, hi = cumulativeDistances.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (cumulativeDistances[mid] <= targetDistKm) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

function getElapsedTime(progress) {
  const { trackPoints } = state;
  if (!trackPoints.length) return Math.floor(progress * 304);
  const startTime = trackPoints[0].time;
  const endTime = trackPoints[trackPoints.length - 1].time;
  const totalMs = endTime - startTime;
  if (!totalMs || isNaN(totalMs)) return Math.floor(progress * 304);
  return Math.floor((progress * totalMs) / 1000);
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}
