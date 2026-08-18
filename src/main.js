/**
 * main.js — Application Entry Point v2
 * Orchestrates: GPX loading → Map init → Waypoints → Animation → UI
 * Includes: auto-pause at waypoints → open panorama → resume
 */

import { loadGPX } from './gpx.js';
import { initMap, addRouteLayers, fitRouteToView, getMap } from './map.js';
import { addWaypointMarkers } from './waypoints.js';
import { initAnimation, pause } from './animation.js';
import { initUI, updateUIProgress, updateLoadingProgress, hideLoadingScreen, setPlayingState } from './ui.js';
import { triggerPanoramaWithZoom } from './panorama.js';

window._gpxData = null;
window._waypointData = [];

async function bootstrap() {
  try {
    updateLoadingProgress(10);

    // ── Init map (Google → ESRI fallback) ──
    let mapSource = 'google';
    let map;
    try {
      map = await initMap('map', 'google');
      updateLoadingProgress(30);
    } catch (err) {
      console.warn('Google Maps tiles failed, switching to ESRI:', err);
      mapSource = 'esri';
      map = await initMap('map', 'esri');
      updateLoadingProgress(30);
      document.querySelector('#src-google')?.classList.remove('active');
      document.querySelector('#src-esri')?.classList.add('active');
    }

    // ── Load GPX ──
    updateLoadingProgress(50);
    const gpxData = await loadGPX('/data/route.gpx');
    window._gpxData = gpxData;
    window._waypointData = gpxData.waypoints;

    console.log(`✅ GPX: "${gpxData.routeName}" | ${gpxData.trackPoints.length} pts | ${gpxData.totalDistance.toFixed(2)} km`);

    updateLoadingProgress(65);

    // ── Add route layers ──
    addRouteLayers(gpxData.trackGeoJSON);
    updateLoadingProgress(75);

    // ── Add waypoint markers ──
    addWaypointMarkers(gpxData.waypoints);
    updateLoadingProgress(82);

    // ── Fit map to route ──
    fitRouteToView(gpxData.coordinates);
    updateLoadingProgress(88);

    // ── Init animation with waypoint trigger callback ──
    initAnimation(gpxData, {
      onProgressUpdate: (progress, coord, elapsed, pointIdx) => {
        updateUIProgress(progress, coord, elapsed, pointIdx);
      },
      onComplete: () => {
        setPlayingState(false);
        showCompletionToast();
      },
      /**
       * Called when avatar crosses a waypoint with a 360° photo
       * Auto-pause animation → zoom in camera & hide avatar → open panorama with "Lanjutkan Rute" button
       */
      onWaypointReached: (wp) => {
        pause();
        setPlayingState(false);
        triggerPanoramaWithZoom(wp, true); // true = auto-triggered → shows resume button
      },
    });
    updateLoadingProgress(94);

    // ── Init UI ──
    initUI(gpxData);

    // Update stats
    const routeNameEl = document.getElementById('route-name');
    if (routeNameEl) routeNameEl.textContent = gpxData.routeName;

    const distEl = document.getElementById('stat-distance');
    if (distEl) distEl.textContent = gpxData.totalDistance.toFixed(2);

    const checkpointsEl = document.getElementById('stat-checkpoints');
    if (checkpointsEl) {
      checkpointsEl.textContent = gpxData.waypoints.filter(w => w.isInteractive).length;
    }

    updateLoadingProgress(100);

    await new Promise(r => setTimeout(r, 400));
    hideLoadingScreen();

    // ── Re-add layers on source switch ──
    map.on('sourceswitched', () => {
      if (window._gpxData) {
        addRouteLayers(window._gpxData.trackGeoJSON);
        addWaypointMarkers(window._waypointData);
      }
    });

    console.log('🚀 Peta Rute Lari v2 — Ready!');

  } catch (err) {
    console.error('Bootstrap error:', err);
    showErrorState(err);
  }
}

function showCompletionToast() {
  const toast = document.createElement('div');
  toast.style.cssText = `
    position:fixed;top:50%;left:50%;
    transform:translate(-50%,-50%);
    background:white;border-radius:20px;
    padding:24px 32px;box-shadow:0 20px 60px rgba(0,0,0,0.2);
    text-align:center;z-index:300;
    font-family:'Plus Jakarta Sans',sans-serif;
    animation:toast-in 0.4s cubic-bezier(0.34,1.56,0.64,1);
  `;
  toast.innerHTML = `
    <i class="ci-Star" style="font-size:48px;color:#FC4C02;display:block;margin-bottom:12px"></i>
    <div style="font-size:20px;font-weight:800;color:#111827;margin-bottom:6px">Selesai!</div>
    <div style="font-size:14px;color:#6B7280">Rute berhasil diselesaikan</div>
  `;
  const style = document.createElement('style');
  style.textContent = `
    @keyframes toast-in {
      from{opacity:0;transform:translate(-50%,-50%) scale(0.8)}
      to{opacity:1;transform:translate(-50%,-50%) scale(1)}
    }
  `;
  document.head.appendChild(style);
  document.body.appendChild(toast);
  setTimeout(() => {
    toast.style.transition = 'opacity 0.3s ease';
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  }, 2500);
}

function showErrorState(err) {
  const loading = document.getElementById('loading-screen');
  if (loading) {
    loading.innerHTML = `
      <div class="loading-content">
        <i class="ci-Stop_Circle" style="font-size:56px;color:#EF4444;display:block;margin-bottom:16px"></i>
        <h1 class="loading-title" style="color:#EF4444">Gagal Memuat</h1>
        <p class="loading-subtitle">${err?.message || 'Error tidak diketahui'}</p>
        <button onclick="location.reload()" style="
          margin-top:20px;padding:12px 24px;background:#FC4C02;
          color:white;border:none;border-radius:12px;
          font-family:'Plus Jakarta Sans',sans-serif;
          font-size:15px;font-weight:700;cursor:pointer;
        ">Coba Lagi</button>
      </div>
    `;
  }
}

bootstrap();
