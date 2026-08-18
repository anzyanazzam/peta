/**
 * ui.js — UI Controls v2
 * Uses coolicons — no emojis
 */

import { play, pause, restart, cycleSpeed, stepForward, stepBackward, setProgress, formatTime } from './animation.js';
import { switchMapSource } from './map.js';

// ── Element References ──
const btnPlay = document.getElementById('btn-play');
const playIcon = document.getElementById('play-icon');
const pauseIcon = document.getElementById('pause-icon');
const btnRestart = document.getElementById('btn-restart');
const btnStepFwd = document.getElementById('btn-step-fwd');
const btnStepBack = document.getElementById('btn-step-back');
const btnSpeed = document.getElementById('btn-speed');
const speedLabel = document.getElementById('speed-label');

const progressTrack = document.getElementById('progress-track');
const progressFill = document.getElementById('progress-fill');
const progressThumb = document.getElementById('progress-thumb');
const progressPct = document.getElementById('progress-pct');
const currentPosName = document.getElementById('current-pos-name');
const waypointTicks = document.getElementById('waypoint-ticks');

const statDistance = document.getElementById('stat-distance');
const statElevation = document.getElementById('stat-elevation');
const statTime = document.getElementById('stat-time');

const mapSourceBtn = document.getElementById('map-source-btn');
const mapSourcePanel = document.getElementById('map-source-panel');

const loadingScreen = document.getElementById('loading-screen');
const loadingFill = document.getElementById('loading-fill');

const elevationCanvas = document.getElementById('elevation-chart');

let isPlayingState = false;
let isDragging = false;
let gpxData = null;
let currentSource = 'google';

// ── Icon classes for waypoint type labels ──
const WP_TYPE_ICON = {
  minum: 'ci-Water_Drop',
  sedotan: 'ci-Water_Drop',
  stempel: 'ci-Check',
  start: 'ci-Flag',
  finish: 'ci-Star',
};

export function initUI(data) {
  gpxData = data;
  bindPlaybackControls();
  bindProgressBar();
  bindMapSourceControls();
  renderWaypointTicks(data.waypoints, data.totalDistance);
  renderElevationChart(data.trackPoints);
}

export function updateUIProgress(progress, coord, elapsedSec, pointIdx) {
  if (isDragging) return;

  const pct = progress * 100;
  progressFill.style.width = `${pct}%`;
  progressThumb.style.left = `${pct}%`;
  progressPct.textContent = `${Math.round(pct)}%`;

  const distSoFar = progress * (gpxData?.totalDistance || 0);
  statDistance.textContent = distSoFar.toFixed(2);
  statTime.textContent = formatTime(elapsedSec);

  if (gpxData?.trackPoints[pointIdx]) {
    const ele = gpxData.trackPoints[pointIdx].ele;
    if (ele > 0) statElevation.textContent = Math.round(ele);
  }

  // Update nearest waypoint name label (no emoji)
  const nearWp = findNearestWaypoint(progress);
  if (nearWp) {
    const iconClass = WP_TYPE_ICON[nearWp.type] || 'ci-Map_Pin';
    currentPosName.innerHTML = `<i class="${iconClass}" style="font-size:12px;margin-right:3px;vertical-align:middle"></i>${nearWp.label}`;
  } else {
    currentPosName.innerHTML = '';
  }
}

export function updateLoadingProgress(pct) {
  if (loadingFill) loadingFill.style.width = `${pct}%`;
}

export function hideLoadingScreen() {
  if (!loadingFill) return;
  loadingFill.style.width = '100%';
  setTimeout(() => {
    if (loadingScreen) {
      loadingScreen.classList.add('hidden');
      setTimeout(() => loadingScreen?.remove(), 600);
    }
  }, 350);
}

export function setPlayingState(playing) {
  isPlayingState = playing;
  if (playing) {
    playIcon.style.display = 'none';
    pauseIcon.style.display = 'block';
  } else {
    playIcon.style.display = 'block';
    pauseIcon.style.display = 'none';
  }
}

// ── Playback Controls ──

function bindPlaybackControls() {
  btnPlay.addEventListener('click', () => {
    if (isPlayingState) {
      pause();
      setPlayingState(false);
    } else {
      play();
      setPlayingState(true);
    }
  });

  btnRestart.addEventListener('click', () => {
    restart();
    setPlayingState(false);
    updateUIProgress(0, null, 0, 0);
  });

  btnStepFwd.addEventListener('click', () => {
    if (isPlayingState) { pause(); setPlayingState(false); }
    stepForward();
  });

  btnStepBack.addEventListener('click', () => {
    if (isPlayingState) { pause(); setPlayingState(false); }
    stepBackward();
  });

  btnSpeed.addEventListener('click', () => {
    const newSpeed = cycleSpeed();
    speedLabel.textContent = `${newSpeed}×`;
  });
}

// ── Progress Bar (Scrubbing) ──

function bindProgressBar() {
  let trackRect = null;

  const calcProgress = (clientX) => {
    if (!trackRect) trackRect = progressTrack.getBoundingClientRect();
    return Math.max(0, Math.min(1, (clientX - trackRect.left) / trackRect.width));
  };

  progressTrack.addEventListener('mousedown', (e) => {
    isDragging = true;
    trackRect = progressTrack.getBoundingClientRect();
    applyProgress(calcProgress(e.clientX));
    const onMove = (e) => applyProgress(calcProgress(e.clientX));
    const onUp = () => { isDragging = false; document.removeEventListener('mousemove', onMove); document.removeEventListener('mouseup', onUp); };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  });

  progressTrack.addEventListener('touchstart', (e) => {
    e.preventDefault();
    isDragging = true;
    trackRect = progressTrack.getBoundingClientRect();
    applyProgress(calcProgress(e.touches[0].clientX));
    const onMove = (e) => { e.preventDefault(); applyProgress(calcProgress(e.touches[0].clientX)); };
    const onEnd = () => { isDragging = false; document.removeEventListener('touchmove', onMove); document.removeEventListener('touchend', onEnd); };
    document.addEventListener('touchmove', onMove, { passive: false });
    document.addEventListener('touchend', onEnd);
  }, { passive: false });
}

function applyProgress(p) {
  progressFill.style.width = `${p * 100}%`;
  progressThumb.style.left = `${p * 100}%`;
  progressPct.textContent = `${Math.round(p * 100)}%`;
  setProgress(p);
}

// ── Waypoint Ticks ──

function renderWaypointTicks(waypoints, totalDistance) {
  waypointTicks.innerHTML = '';
  waypoints.forEach((wp) => {
    if (!wp.isInteractive || wp.progress == null) return;
    const tick = document.createElement('div');
    tick.className = `waypoint-tick ${wp.type}`;
    tick.style.left = `${wp.progress * 100}%`;
    tick.title = wp.label;
    waypointTicks.appendChild(tick);
  });
}

// ── Elevation Chart ──

function renderElevationChart(trackPoints) {
  if (!elevationCanvas || !trackPoints?.length) return;

  const dpr = window.devicePixelRatio || 1;
  const cssW = elevationCanvas.parentElement?.clientWidth || 400;
  const cssH = 30;
  elevationCanvas.width = cssW * dpr;
  elevationCanvas.height = cssH * dpr;
  elevationCanvas.style.width = '100%';
  elevationCanvas.style.height = `${cssH}px`;

  const ctx = elevationCanvas.getContext('2d');
  ctx.scale(dpr, dpr);

  const elevations = trackPoints.map(p => p.ele).filter(e => e > 0);
  if (elevations.length < 2) return;

  const minEle = Math.min(...elevations);
  const maxEle = Math.max(...elevations);
  const range = maxEle - minEle || 1;
  const W = cssW, H = cssH, padY = 3;
  const plotH = H - padY * 2;

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, 'rgba(252, 76, 2, 0.55)');
  grad.addColorStop(1, 'rgba(252, 76, 2, 0.04)');

  ctx.clearRect(0, 0, W, H);

  ctx.beginPath();
  elevations.forEach((ele, i) => {
    const x = (i / (elevations.length - 1)) * W;
    const y = padY + plotH - ((ele - minEle) / range) * plotH;
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  });
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.beginPath();
  elevations.forEach((ele, i) => {
    const x = (i / (elevations.length - 1)) * W;
    const y = padY + plotH - ((ele - minEle) / range) * plotH;
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  });
  ctx.strokeStyle = 'rgba(252, 76, 2, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

// ── Map Source Switcher ──

function bindMapSourceControls() {
  mapSourceBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    mapSourcePanel.hasAttribute('hidden')
      ? mapSourcePanel.removeAttribute('hidden')
      : mapSourcePanel.setAttribute('hidden', '');
  });

  document.addEventListener('click', (e) => {
    if (!mapSourcePanel.contains(e.target) && e.target !== mapSourceBtn) {
      mapSourcePanel.setAttribute('hidden', '');
    }
  });

  document.querySelectorAll('.source-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const src = btn.getAttribute('data-source');
      if (src === currentSource) { mapSourcePanel.setAttribute('hidden', ''); return; }
      document.querySelectorAll('.source-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentSource = src;
      mapSourcePanel.setAttribute('hidden', '');
      await switchMapSource(src);
    });
  });
}

// ── Helpers ──

function findNearestWaypoint(progress) {
  if (!gpxData?.waypoints) return null;
  let nearest = null;
  let minDist = 0.08;
  gpxData.waypoints.forEach((wp) => {
    if (!wp.isInteractive) return;
    const dist = Math.abs(wp.progress - progress);
    if (dist < minDist) { minDist = dist; nearest = wp; }
  });
  return nearest;
}
