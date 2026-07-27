/* =========================================================
   HORIZON VR — application logic
   Handles: site data, menu rendering, scene navigation between
   sites/photos, HUD updates, and the compass HUD element.
   ========================================================= */

const SITES = [
  {
    id: "isle-of-wight",
    name: "Isle of Wight",
    region: "South Coast · Island",
    thumb: "assets/thumbs/isle-of-wight.jpg",
    panoramas: ["#pano-isle-of-wight-1", "#pano-isle-of-wight-2"],
    caption: "England's largest island, protected since 1963. Chalk cliffs fall to the sea at the Needles, and the coastline became a UNESCO Biosphere Reserve in 2019."
  },
  {
    id: "northumberland-coast",
    name: "Northumberland Coast",
    region: "Far North · Coast",
    thumb: "assets/thumbs/northumberland-coast.jpg",
    panoramas: ["#pano-northumberland-coast-1", "#pano-northumberland-coast-2"],
    caption: "England's most northerly protected coastline, safeguarded since 1958. Bamburgh and Dunstanburgh Castles watch over 40 miles of beaches, dunes and the holy island of Lindisfarne."
  },
  {
    id: "suffolk-essex-coast",
    name: "Suffolk & Essex Coast",
    region: "East Anglia · Coast",
    thumb: "assets/thumbs/suffolk-essex-coast.jpg",
    panoramas: ["#pano-suffolk-essex-coast-1", "#pano-suffolk-essex-coast-2"],
    caption: "Sixty miles of quiet estuaries, heathland and shingle beach across Suffolk and Essex. Five rivers reach the sea here, alongside the RSPB's Minsmere reserve."
  },
  {
    id: "wye-valley",
    name: "Wye Valley",
    region: "Welsh Border · River Valley",
    thumb: "assets/thumbs/wye-valley.jpg",
    panoramas: ["#pano-wye-valley-1", "#pano-wye-valley-2"],
    caption: "A limestone gorge carved by the River Wye along the England-Wales border. Ancient woodland covers the slopes below Tintern Abbey, protected since 1971."
  }
];

const state = {
  siteIndex: 0,
  panoIndex: 0,
  inScene: false,
  zoom: 1
};

const ZOOM_MIN = 0.6;
const ZOOM_MAX = 2.5;
const ZOOM_STEP = 0.12;

const el = {
  loadingScreen: document.getElementById("loading-screen"),
  loaderFill: document.getElementById("loader-fill"),
  loaderText: document.getElementById("loader-text"),
  menuScreen: document.getElementById("menu-screen"),
  siteArc: document.getElementById("site-arc"),
  scene: document.getElementById("vr-scene"),
  sky: document.getElementById("sky"),
  camera: document.getElementById("camera"),
  hud: document.getElementById("hud"),
  hudRegion: document.getElementById("hud-region"),
  hudTitle: document.getElementById("hud-title"),
  hudCaption: document.getElementById("hud-caption"),
  fadeOverlay: document.getElementById("fade-overlay"),
  btnMenu: document.getElementById("btn-menu"),
  btnNextSite: document.getElementById("btn-next-site"),
  btnPrevSite: document.getElementById("btn-prev-site"),
  btnZoomIn: document.getElementById("btn-zoom-in"),
  btnZoomOut: document.getElementById("btn-zoom-out"),
  zoomLevel: document.getElementById("zoom-level"),
  hotspotSwap: document.getElementById("hotspot-swap"),
  hotspotMenu: document.getElementById("hotspot-menu"),
  compassNeedle: document.getElementById("compass-needle")
};

/* ---------- Menu rendering ---------- */
function renderMenu() {
  el.siteArc.innerHTML = "";
  SITES.forEach((site, index) => {
    const card = document.createElement("button");
    card.className = "site-card";
    card.type = "button";
    card.setAttribute("aria-label", `Explore ${site.name} in 360`);
    card.innerHTML = `
      <img src="${site.thumb}" alt="" loading="lazy">
      <span class="site-card-region">${site.region}</span>
      <span class="site-card-name">${site.name}</span>
      <span class="site-card-cta">Explore →</span>
    `;
    card.addEventListener("click", () => enterSite(index));
    el.siteArc.appendChild(card);
  });
}

/* ---------- Scene / HUD transitions ---------- */
function updateHud() {
  const site = SITES[state.siteIndex];
  el.hudRegion.textContent = site.region;
  el.hudTitle.textContent = site.name;
  el.hudCaption.textContent = site.caption;
}

function setSky(panoSelector) {
  el.sky.setAttribute("material", "src", panoSelector);
}

/* ---------- Zoom (adjusts the camera's zoom factor — a-frame/three.js
   handle this as a projection-matrix change, so it works the same way
   whether the visitor is using a mouse, a trackpad, touch, or the buttons) ---------- */
function setZoom(z) {
  state.zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));
  if (el.camera) el.camera.setAttribute("camera", "zoom", state.zoom);
  if (el.zoomLevel) el.zoomLevel.textContent = Math.round(state.zoom * 100) + "%";
}

function resetZoom() {
  setZoom(1);
}

function withFade(callback) {
  el.fadeOverlay.classList.add("active");
  window.setTimeout(() => {
    callback();
    window.setTimeout(() => el.fadeOverlay.classList.remove("active"), 60);
  }, 420);
}

function enterSite(index) {
  state.siteIndex = index;
  state.panoIndex = 0;
  const site = SITES[index];

  withFade(() => {
    setSky(site.panoramas[0]);
    updateHud();
    resetZoom();
    el.menuScreen.classList.add("hidden");
    el.scene.classList.add("active");
    el.hud.classList.add("active");
    state.inScene = true;
    window.dispatchEvent(new Event("resize"));
  });
}

function returnToMenu() {
  withFade(() => {
    el.scene.classList.remove("active");
    el.hud.classList.remove("active");
    el.menuScreen.classList.remove("hidden");
    state.inScene = false;
  });
}

function showNextPano() {
  const site = SITES[state.siteIndex];
  state.panoIndex = (state.panoIndex + 1) % site.panoramas.length;
  withFade(() => {
    setSky(site.panoramas[state.panoIndex]);
    resetZoom();
  });
}

function changeSite(delta) {
  const nextIndex = (state.siteIndex + delta + SITES.length) % SITES.length;
  enterSite(nextIndex);
}

/* ---------- Compass (reads camera yaw each frame) ----------
   Guarded: the A-Frame library loads from a CDN (see index.html).
   If a visitor's connection drops that request, the tour map should
   still work — only the in-scene extras are skipped. */
if (window.AFRAME) {
  AFRAME.registerComponent("compass-updater", {
    tick: function () {
      if (!state.inScene) return;
      const yawRad = this.el.object3D.rotation.y;
      const yawDeg = yawRad * (180 / Math.PI);
      if (el.compassNeedle) {
        el.compassNeedle.style.transform = `translate(-50%, -100%) rotate(${-yawDeg}deg)`;
      }
    }
  });

  const cameraEl = document.getElementById("camera");
  if (cameraEl) cameraEl.setAttribute("compass-updater", "");
} else {
  console.warn("Horizon VR: A-Frame did not load (offline CDN?). Tour map will work; 360 scenes will not.");
}

/* ---------- Event wiring ---------- */
el.btnMenu.addEventListener("click", returnToMenu);
el.btnNextSite.addEventListener("click", () => changeSite(1));
el.btnPrevSite.addEventListener("click", () => changeSite(-1));
el.hotspotSwap.addEventListener("click", showNextPano);
el.hotspotMenu.addEventListener("click", returnToMenu);

el.btnZoomIn.addEventListener("click", () => setZoom(state.zoom + ZOOM_STEP));
el.btnZoomOut.addEventListener("click", () => setZoom(state.zoom - ZOOM_STEP));

// Mouse wheel / trackpad — small, fixed step per tick rather than using
// deltaY directly, since its magnitude varies wildly between a mouse wheel
// and a trackpad and a raw multiplier feels jumpy on some machines.
el.scene.addEventListener("wheel", (event) => {
  if (!state.inScene) return;
  event.preventDefault();
  setZoom(state.zoom + (event.deltaY > 0 ? -ZOOM_STEP : ZOOM_STEP));
}, { passive: false });

// Touch pinch-to-zoom — only engages with exactly two fingers, so it never
// competes with A-Frame's own single-finger look-around drag.
let pinchStartDist = null;
let pinchStartZoom = 1;

function touchDistance(touches) {
  const dx = touches[0].clientX - touches[1].clientX;
  const dy = touches[0].clientY - touches[1].clientY;
  return Math.sqrt(dx * dx + dy * dy);
}

el.scene.addEventListener("touchstart", (event) => {
  if (event.touches.length === 2) {
    pinchStartDist = touchDistance(event.touches);
    pinchStartZoom = state.zoom;
  }
}, { passive: true });

el.scene.addEventListener("touchmove", (event) => {
  if (event.touches.length === 2 && pinchStartDist) {
    const scale = touchDistance(event.touches) / pinchStartDist;
    setZoom(pinchStartZoom * scale);
  }
}, { passive: true });

el.scene.addEventListener("touchend", (event) => {
  if (event.touches.length < 2) pinchStartDist = null;
});

document.addEventListener("keydown", (event) => {
  if (!state.inScene) return;
  if (event.key === "Escape") returnToMenu();
  if (event.key === "ArrowRight") changeSite(1);
  if (event.key === "ArrowLeft") changeSite(-1);
  if (event.key === "+" || event.key === "=") setZoom(state.zoom + ZOOM_STEP);
  if (event.key === "-" || event.key === "_") setZoom(state.zoom - ZOOM_STEP);
});

/* ---------- Loading sequence ---------- */
renderMenu();

let sceneReady = false;
let minTimeElapsed = false;

function tryReveal() {
  if (!(sceneReady && minTimeElapsed)) return;
  el.loadingScreen.classList.add("fade-out");
  window.setTimeout(() => el.loadingScreen.classList.add("hidden"), 650);
}

window.setTimeout(() => { el.loaderFill.style.width = "100%"; }, 60);
window.setTimeout(() => { minTimeElapsed = true; tryReveal(); }, 1300);

el.scene.addEventListener("loaded", () => {
  sceneReady = true;
  el.loaderText.textContent = "Ready.";
  tryReveal();
});

// Safety net: if the A-Frame "loaded" event is ever missed (e.g. a slow
// network on first CDN fetch), don't leave the visitor stuck on the
// loading screen.
window.setTimeout(() => { sceneReady = true; tryReveal(); }, 6000);
