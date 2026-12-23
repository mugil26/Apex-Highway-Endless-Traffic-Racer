import {
  CAR_CATALOG,
  COLOR_SWATCHES,
  createDefaultDifficultyConfigs,
  createDefaultKeybinds,
  getCarById,
  resolveCarPaint,
} from './cars-data.js';
import { drawPlayerCar } from './cars.js';
import { SoundEngine } from './audio.js';
import { SyncManager } from './storage.js';
import { TrafficRacerGame } from './game.js';

function formatNumber(n) {
  return Math.floor(n || 0).toLocaleString('en-US');
}

function formatDistanceMeters(meters) {
  const m = Math.max(0, Number(meters) || 0);
  if (m >= 1000) {
    return `${(m / 1000).toFixed(2)} km`;
  }
  return `${Math.round(m)} m`;
}

function formatLifetimeDistance(meters) {
  const m = Math.max(0, Number(meters) || 0);
  return `${(m / 1000).toFixed(2)} km`;
}

function formatDuration(totalSeconds) {
  const secs = Math.max(0, Math.floor(totalSeconds || 0));
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

const sync = new SyncManager();
const soundEngine = new SoundEngine(() => sync.getSettings());

const canvas = document.getElementById('game-canvas');
const hudEl = document.getElementById('hud');
const touchControlsEl = document.getElementById('touch-controls');
const menuOverlayEl = document.getElementById('menu-overlay');
const garageModalEl = document.getElementById('garage-modal');
const settingsModalEl = document.getElementById('settings-modal');
const pauseModalEl = document.getElementById('pause-modal');
const gameoverModalEl = document.getElementById('gameover-modal');

// Menu & telemetry elements
const menuCoinsEl = document.getElementById('menu-coins');
const menuBestScoreEl = document.getElementById('menu-best-score');
const menuEquippedCarEl = document.getElementById('menu-equipped-car');
const menuCarClassEl = document.getElementById('menu-car-class');
const menuCarPreviewCanvas = document.getElementById('menu-car-preview');
const menuTotalRunsEl = document.getElementById('menu-total-runs');
const telemetryDistanceEl = document.getElementById('telemetry-distance');
const telemetryOvertakesEl = document.getElementById('telemetry-overtakes');
const telemetryNearMissesEl = document.getElementById('telemetry-nearmisses');
const telemetryTimeEl = document.getElementById('telemetry-time');
const syncBadgeEl = document.getElementById('sync-badge');
const syncTextEl = document.getElementById('sync-text');

// HUD elements
const hudScoreEl = document.getElementById('hud-score');
const hudDistanceEl = document.getElementById('hud-distance');
const hudCoinsEl = document.getElementById('hud-coins');
const hudLivesEl = document.getElementById('hud-lives');
const hudSpeedEl = document.getElementById('hud-speed');
const hudBoostFillEl = document.getElementById('hud-boost-fill');
const hudOvertakesEl = document.getElementById('hud-overtakes');
const hudNearMissesEl = document.getElementById('hud-nearmisses');
const hudBoostKeyEl = document.getElementById('hud-boost-key');
const menuControlsHintEl = document.getElementById('menu-controls-hint');
const btnHudMute = document.getElementById('btn-hud-mute');

// Garage elements
const garageCoinsEl = document.getElementById('garage-coins');
const garageGridEl = document.getElementById('garage-grid');
const colorSwatchesEl = document.getElementById('color-swatches');

// Settings & Controller elements
const tabBtns = Array.from(document.querySelectorAll('.tab-btn'));
const tabPanels = Array.from(document.querySelectorAll('[data-tab-panel]'));
const toggleSoundEl = document.getElementById('toggle-sound');
const toggleBoostSfxEl = document.getElementById('toggle-boost-sfx');
const toggleCoinSfxEl = document.getElementById('toggle-coin-sfx');
const toggleImpactSfxEl = document.getElementById('toggle-impact-sfx');

const rangeSpeedScaleEl = document.getElementById('range-speed-scale');
const speedScaleLabelEl = document.getElementById('speed-scale-label');
const rangeThrottleEl = document.getElementById('range-throttle');
const throttleLabelEl = document.getElementById('throttle-label');
const rangeBrakeEl = document.getElementById('range-brake');
const brakeLabelEl = document.getElementById('brake-label');
const rangeSensitivityEl = document.getElementById('range-sensitivity');
const sensitivityLabelEl = document.getElementById('sensitivity-label');
const rangeBoostPowerEl = document.getElementById('range-boost-power');
const boostPowerLabelEl = document.getElementById('boost-power-label');
const selectOnScreenControllerEl = document.getElementById('select-onscreen-controller');
const selectMobileStyleEl = document.getElementById('select-mobile-style');
const selectMobileLayoutEl = document.getElementById('select-mobile-layout');
const selectMobileSizeEl = document.getElementById('select-mobile-size');
const controllerDeviceBadgeEl = document.getElementById('controller-device-badge');
const btnProfileDesktop = document.getElementById('btn-profile-desktop');
const btnProfileMobile = document.getElementById('btn-profile-mobile');
const controllerDesktopPanelEl = document.getElementById('controller-desktop-panel');
const controllerMobilePanelEl = document.getElementById('controller-mobile-panel');
const keybindButtons = Array.from(document.querySelectorAll('.keybind-btn'));

const toggleShakeEl = document.getElementById('toggle-shake');
const selectCityDetailEl = document.getElementById('select-city-detail');

// Difficulty elements
const menuDiffPills = Array.from(document.querySelectorAll('.diff-pill'));
const modalDiffPills = Array.from(document.querySelectorAll('.diff-pill-modal'));
const rangeDiffLivesEl = document.getElementById('range-diff-lives');
const diffLivesLabelEl = document.getElementById('diff-lives-label');
const rangeDiffDensityEl = document.getElementById('range-diff-density');
const diffDensityLabelEl = document.getElementById('diff-density-label');
const rangeDiffSpeedEl = document.getElementById('range-diff-speed');
const diffSpeedLabelEl = document.getElementById('diff-speed-label');
const rangeDiffRampEl = document.getElementById('range-diff-ramp');
const diffRampLabelEl = document.getElementById('diff-ramp-label');
const rangeDiffLaneEl = document.getElementById('range-diff-lane');
const diffLaneLabelEl = document.getElementById('diff-lane-label');

const btnResetPrompt = document.getElementById('btn-reset-prompt');
const resetConfirmGroup = document.getElementById('reset-confirm-group');

// Summary elements
const gameoverNewBestEl = document.getElementById('gameover-new-best');
const summaryScoreEl = document.getElementById('summary-score');
const summaryCoinsEl = document.getElementById('summary-coins');
const summaryDistanceEl = document.getElementById('summary-distance');
const summaryOvertakesEl = document.getElementById('summary-overtakes');
const summaryNearMissesEl = document.getElementById('summary-nearmisses');
const summaryTimeEl = document.getElementById('summary-time');

const mobileMediaQuery = window.matchMedia('(hover: none) and (pointer: coarse), (max-width: 860px)');

function isMobileDevice() {
  return mobileMediaQuery.matches;
}

let settingsReturnTarget = 'menu'; // 'menu' | 'pause'
let settingsCoinTestCombo = 0;
let listeningAction = null;
let controllerProfileView = isMobileDevice() ? 'mobile' : 'desktop';

function formatKeyLabel(code) {
  const map = {
    ArrowLeft: '←',
    ArrowRight: '→',
    ArrowUp: '↑',
    ArrowDown: '↓',
    Space: 'Space',
    ShiftLeft: 'L-Shift',
    ShiftRight: 'R-Shift',
    ControlLeft: 'L-Ctrl',
    ControlRight: 'R-Ctrl',
  };
  if (map[code]) return map[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return code;
}

function setActiveSettingsTab(tabName) {
  for (const btn of tabBtns) {
    const active = btn.dataset.tab === tabName;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  }
  for (const panel of tabPanels) {
    panel.classList.toggle('hidden', panel.dataset.tabPanel !== tabName);
  }
}

function updateHud(stats) {
  hudScoreEl.textContent = formatNumber(stats.score);
  hudDistanceEl.textContent = formatDistanceMeters(stats.distance);
  hudCoinsEl.textContent = formatNumber(stats.coins);
  const lives = Math.max(0, Math.round(stats.lives ?? 2));
  const maxLives = Math.max(lives, Math.round(stats.maxLives ?? 2));
  const hearts = [];
  for (let i = 0; i < maxLives; i += 1) {
    hearts.push(i < lives ? '♥' : '♡');
  }
  hudLivesEl.textContent = hearts.join(' ');
  hudLivesEl.parentElement.classList.toggle('low-lives', lives <= 1);
  hudSpeedEl.textContent = `${stats.speedKmh} km/h`;
  hudOvertakesEl.textContent = formatNumber(stats.overtakes);
  hudNearMissesEl.textContent = formatNumber(stats.nearMisses);

  const pct = Math.max(0, Math.min(100, stats.boostEnergy));
  hudBoostFillEl.style.width = `${pct.toFixed(1)}%`;
  hudBoostFillEl.classList.toggle('active', Boolean(stats.boosting));
}

function showGameplayChrome(visible) {
  hudEl.classList.toggle('hidden', !visible);
  touchControlsEl.classList.toggle('hidden', !visible);
}

function openMenu() {
  pauseModalEl.classList.add('hidden');
  gameoverModalEl.classList.add('hidden');
  garageModalEl.classList.add('hidden');
  settingsModalEl.classList.add('hidden');
  showGameplayChrome(false);
  menuOverlayEl.classList.remove('hidden');
  game.setMenuMode();
}

function startGame() {
  soundEngine.unlock();
  menuOverlayEl.classList.add('hidden');
  garageModalEl.classList.add('hidden');
  settingsModalEl.classList.add('hidden');
  pauseModalEl.classList.add('hidden');
  gameoverModalEl.classList.add('hidden');
  showGameplayChrome(true);
  game.startNewRun();
}

function handleGameOver(runSummary) {
  const { isNewBest } = sync.recordRun(runSummary);

  showGameplayChrome(false);
  gameoverNewBestEl.classList.toggle('hidden', !isNewBest);
  summaryScoreEl.textContent = formatNumber(runSummary.score);
  summaryCoinsEl.textContent = `+${formatNumber(runSummary.coinsEarned)}`;
  summaryDistanceEl.textContent = formatDistanceMeters(runSummary.distance);
  summaryOvertakesEl.textContent = formatNumber(runSummary.overtakes);
  summaryNearMissesEl.textContent = formatNumber(runSummary.nearMisses);
  summaryTimeEl.textContent = formatDuration(runSummary.timeDriven);

  gameoverModalEl.classList.remove('hidden');
}

const game = new TrafficRacerGame({
  canvas,
  soundEngine,
  getProfile: () => sync.getProfile(),
  onHudUpdate: updateHud,
  onGameOver: handleGameOver,
});

function renderMenuAndSettings({ profile, status, pendingCount }) {
  // Top bar pills & telemetry
  menuCoinsEl.textContent = formatNumber(profile.coins);
  garageCoinsEl.textContent = formatNumber(profile.coins);
  menuBestScoreEl.textContent = formatNumber(profile.bestScore);

  const activeCar = getCarById(profile.selectedCar);
  menuEquippedCarEl.textContent = activeCar.name;
  if (menuCarClassEl) {
    menuCarClassEl.textContent = activeCar.category;
  }
  if (menuCarPreviewCanvas) {
    const mctx = menuCarPreviewCanvas.getContext('2d');
    mctx.setTransform(2, 0, 0, 2, 0, 0);
    mctx.clearRect(0, 0, 112, 64);
    const glow = mctx.createRadialGradient(56, 32, 4, 56, 32, 40);
    glow.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
    glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    mctx.fillStyle = glow;
    mctx.beginPath();
    mctx.arc(56, 32, 40, 0, Math.PI * 2);
    mctx.fill();

    drawPlayerCar(mctx, {
      x: 56,
      y: 32,
      w: 28,
      h: 56,
      angle: -1.15,
      color: resolveCarPaint(activeCar, profile.selectedColor),
      accentColor: activeCar.accentColor,
      number: activeCar.number,
      style: activeCar.style,
      boosting: true,
      headlights: false,
      time: 1.2,
    });
  }
  menuTotalRunsEl.textContent = `${profile.totalRuns} ${profile.totalRuns === 1 ? 'run' : 'runs'}`;

  telemetryDistanceEl.textContent = formatLifetimeDistance(profile.telemetry.distance);
  telemetryOvertakesEl.textContent = formatNumber(profile.telemetry.overtakes);
  telemetryNearMissesEl.textContent = formatNumber(profile.telemetry.nearMisses);
  telemetryTimeEl.textContent = formatDuration(profile.telemetry.timeDriven);

  // Sync status badge
  syncBadgeEl.dataset.status = status;
  if (status === 'synced') {
    syncTextEl.textContent = 'Synced';
  } else if (status === 'syncing') {
    syncTextEl.textContent = pendingCount > 0 ? `Syncing (${pendingCount})` : 'Syncing...';
  } else {
    syncTextEl.textContent =
      pendingCount > 0 ? `Offline • ${pendingCount} queued` : 'Offline • Local Save';
  }

  // Settings & Controller controls
  const s = profile.settings;
  toggleSoundEl.checked = Boolean(s.soundEnabled);
  toggleBoostSfxEl.checked = Boolean(s.boostSfx);
  toggleCoinSfxEl.checked = Boolean(s.coinSfx);
  toggleImpactSfxEl.checked = Boolean(s.impactSfx);

  const speedScale = Number(s.speedScale ?? 1.0);
  const throttleResponse = Number(s.throttleResponse ?? 1.0);
  const brakePower = Number(s.brakePower ?? 1.0);
  const steerSensitivity = Number(s.steerSensitivity ?? 1.0);
  const boostPower = Number(s.boostPower ?? 1.0);

  rangeSpeedScaleEl.value = String(speedScale);
  speedScaleLabelEl.textContent = `${speedScale.toFixed(2)}x`;
  rangeThrottleEl.value = String(throttleResponse);
  throttleLabelEl.textContent = `${throttleResponse.toFixed(2)}x`;
  rangeBrakeEl.value = String(brakePower);
  brakeLabelEl.textContent = `${brakePower.toFixed(2)}x`;
  rangeSensitivityEl.value = String(steerSensitivity);
  sensitivityLabelEl.textContent = `${steerSensitivity.toFixed(2)}x`;
  rangeBoostPowerEl.value = String(boostPower);
  boostPowerLabelEl.textContent = `${boostPower.toFixed(2)}x`;

  const controllerMode = s.onScreenController || 'auto';
  const mobileStyle = s.mobileControlStyle || 'both';
  const mobileLayout = s.mobileLayout || 'right-handed';
  const mobileSize = s.mobileButtonSize || 'normal';

  selectOnScreenControllerEl.value = controllerMode;
  selectMobileStyleEl.value = mobileStyle;
  selectMobileLayoutEl.value = mobileLayout;
  selectMobileSizeEl.value = mobileSize;

  touchControlsEl.dataset.mode = controllerMode;
  touchControlsEl.dataset.style = mobileStyle;
  touchControlsEl.dataset.layout = mobileLayout;
  touchControlsEl.dataset.size = mobileSize;

  const mobileEnv = isMobileDevice();
  controllerDeviceBadgeEl.textContent = mobileEnv ? 'Mobile' : 'Desktop';
  btnProfileDesktop.classList.toggle('active', controllerProfileView === 'desktop');
  btnProfileMobile.classList.toggle('active', controllerProfileView === 'mobile');
  controllerDesktopPanelEl.classList.toggle('hidden', controllerProfileView !== 'desktop');
  controllerMobilePanelEl.classList.toggle('hidden', controllerProfileView !== 'mobile');

  const binds = { ...createDefaultKeybinds(), ...(s.keybinds || {}) };
  for (const btn of keybindButtons) {
    const action = btn.dataset.action;
    const isListening = listeningAction === action;
    btn.classList.toggle('listening', isListening);
    btn.textContent = isListening ? 'Press key...' : formatKeyLabel(binds[action]);
  }

  hudBoostKeyEl.classList.toggle('hidden', mobileEnv);
  hudBoostKeyEl.textContent = formatKeyLabel(binds.boost).toUpperCase();
  menuControlsHintEl.innerHTML = '';
  if (mobileEnv) {
    const steerHint =
      mobileStyle === 'drag'
        ? 'Drag road to steer'
        : mobileStyle === 'buttons'
          ? 'Tap ◀/▶ to steer'
          : 'Drag road or tap ◀/▶';
    menuControlsHintEl.textContent = `Touch: ${steerHint} · Pedals: Brake / Gas / Boost`;
  } else {
    const appendKbd = (code) => {
      const kbd = document.createElement('kbd');
      kbd.textContent = formatKeyLabel(code);
      menuControlsHintEl.appendChild(kbd);
    };
    menuControlsHintEl.append('Steer: ');
    appendKbd(binds.steerLeft);
    menuControlsHintEl.append('/');
    appendKbd(binds.steerRight);
    menuControlsHintEl.append(' · Gas/Brake: ');
    appendKbd(binds.throttle);
    menuControlsHintEl.append('/');
    appendKbd(binds.brake);
    menuControlsHintEl.append(' · Boost: ');
    appendKbd(binds.boost);
  }

  toggleShakeEl.checked = Boolean(s.screenShake);
  selectCityDetailEl.value = s.cityDetail || 'high';

  // Difficulty mode & editable mode parameters
  const diffMode = s.difficultyMode || 'normal';
  const defaultDiffConfigs = createDefaultDifficultyConfigs();
  const activeDiff = {
    ...(defaultDiffConfigs[diffMode] || defaultDiffConfigs.normal),
    ...(s.difficultyConfigs?.[diffMode] || {}),
  };

  for (const btn of [...menuDiffPills, ...modalDiffPills]) {
    btn.classList.toggle('active', btn.dataset.diffMode === diffMode);
  }

  const livesVal = Math.max(1, Math.min(5, Math.round(activeDiff.lives ?? 2)));
  rangeDiffLivesEl.value = String(livesVal);
  diffLivesLabelEl.textContent = `${livesVal} ${livesVal === 1 ? 'life' : 'lives'}`;

  const densityVal = Number(activeDiff.trafficDensity ?? 1.0);
  rangeDiffDensityEl.value = String(densityVal);
  diffDensityLabelEl.textContent = `${densityVal.toFixed(2)}x`;

  const speedVal = Number(activeDiff.trafficSpeed ?? 1.0);
  rangeDiffSpeedEl.value = String(speedVal);
  diffSpeedLabelEl.textContent = `${speedVal.toFixed(2)}x`;

  const rampVal = Number(activeDiff.rampRate ?? 1.0);
  rangeDiffRampEl.value = String(rampVal);
  diffRampLabelEl.textContent = `${rampVal.toFixed(2)}x`;

  const laneVal = Number(activeDiff.laneActivity ?? 1.0);
  rangeDiffLaneEl.value = String(laneVal);
  diffLaneLabelEl.textContent = `${laneVal.toFixed(2)}x`;

  btnHudMute.textContent = s.soundEnabled ? '🔊' : '🔇';
  btnHudMute.title = s.soundEnabled ? 'Mute Sound' : 'Unmute Sound';

  if (!garageModalEl.classList.contains('hidden')) {
    renderGarage();
  }
}

function renderGarage() {
  const profile = sync.getProfile();

  // Render paint swatches
  colorSwatchesEl.innerHTML = '';
  for (const swatch of COLOR_SWATCHES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'swatch-btn';
    if (swatch.hex === 'factory') {
      btn.classList.add('swatch-factory');
      btn.textContent = '★';
    } else {
      btn.style.backgroundColor = swatch.hex;
    }
    btn.title = swatch.name;
    btn.setAttribute('aria-label', swatch.name);
    if (profile.selectedColor.toLowerCase() === swatch.hex.toLowerCase()) {
      btn.classList.add('active');
    }
    btn.addEventListener('click', () => {
      soundEngine.unlock();
      soundEngine.playUiClick();
      sync.equipCar(undefined, swatch.hex);
      renderGarage();
    });
    colorSwatchesEl.appendChild(btn);
  }

  // Render vehicle cards
  garageGridEl.innerHTML = '';
  for (const car of CAR_CATALOG) {
    const unlocked = profile.unlockedCars.includes(car.id);
    const equipped = profile.selectedCar === car.id;
    const canAfford = profile.coins >= car.cost;

    const card = document.createElement('div');
    card.className = `car-card${equipped ? ' equipped' : ''}`;

    const previewBox = document.createElement('div');
    previewBox.className = 'car-preview-box';

    const classChip = document.createElement('span');
    classChip.className = 'car-class-chip';
    classChip.textContent = car.category;
    previewBox.appendChild(classChip);

    const previewCanvas = document.createElement('canvas');
    previewCanvas.width = 440;
    previewCanvas.height = 272;
    previewCanvas.style.width = '220px';
    previewCanvas.style.height = '136px';
    const pctx = previewCanvas.getContext('2d');
    pctx.setTransform(2, 0, 0, 2, 0, 0);

    // Showroom spotlight glow tailored to each car's paint
    const carColor = resolveCarPaint(car, profile.selectedColor);
    const spotGrad = pctx.createRadialGradient(110, 68, 8, 110, 68, 62);
    spotGrad.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
    spotGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    pctx.fillStyle = spotGrad;
    pctx.beginPath();
    pctx.arc(110, 68, 62, 0, Math.PI * 2);
    pctx.fill();

    drawPlayerCar(pctx, {
      x: 110,
      y: 68,
      w: 50,
      h: 100,
      angle: -0.45,
      color: carColor,
      accentColor: car.accentColor,
      number: car.number,
      style: car.style,
      boosting: equipped,
      headlights: false,
      time: 1.2,
    });
    previewBox.appendChild(previewCanvas);

    const header = document.createElement('div');
    header.className = 'car-card-title';
    const title = document.createElement('strong');
    title.textContent = car.name;
    const badge = document.createElement('span');
    badge.className = 'car-badge';
    badge.textContent = equipped ? 'EQUIPPED' : unlocked ? 'OWNED' : `${car.cost} COINS`;
    header.append(title, badge);

    const tagline = document.createElement('p');
    tagline.className = 'car-tagline';
    tagline.textContent = car.tagline;

    const statsWrap = document.createElement('div');
    statsWrap.className = 'car-stats';
    for (const [label, val] of [
      ['Speed', car.stats.speed],
      ['Handling', car.stats.handling],
      ['Boost', car.stats.boost],
    ]) {
      const row = document.createElement('div');
      row.className = 'stat-bar-row';
      row.innerHTML = `
        <span>${label}</span>
        <div class="stat-bar-track">
          <div class="stat-bar-fill" style="width: ${val * 10}%"></div>
        </div>
      `;
      statsWrap.appendChild(row);
    }

    const actionBtn = document.createElement('button');
    actionBtn.type = 'button';
    if (equipped) {
      actionBtn.className = 'btn btn-secondary';
      actionBtn.textContent = 'Equipped';
      actionBtn.disabled = true;
    } else if (unlocked) {
      actionBtn.className = 'btn btn-primary';
      actionBtn.textContent = 'Select Vehicle';
      actionBtn.addEventListener('click', () => {
        soundEngine.unlock();
        soundEngine.playUiClick();
        sync.equipCar(car.id);
        renderGarage();
      });
    } else {
      actionBtn.className = 'btn btn-primary';
      actionBtn.textContent = canAfford ? `Unlock (${car.cost})` : `Need ${car.cost} Coins`;
      actionBtn.disabled = !canAfford;
      actionBtn.addEventListener('click', () => {
        soundEngine.unlock();
        const res = sync.unlockCar(car.id);
        if (res.ok) {
          soundEngine.playCoinPing(5);
        }
        renderGarage();
      });
    }

    card.append(previewBox, header, tagline, statsWrap, actionBtn);
    garageGridEl.appendChild(card);
  }
}

function openSettings(returnTo = 'menu', initialTab = 'audio') {
  settingsReturnTarget = returnTo;
  listeningAction = null;
  controllerProfileView = isMobileDevice() ? 'mobile' : 'desktop';
  setActiveSettingsTab(initialTab);
  btnResetPrompt.classList.remove('hidden');
  resetConfirmGroup.classList.add('hidden');
  settingsModalEl.classList.remove('hidden');
  renderMenuAndSettings({
    profile: sync.getProfile(),
    status: sync.status,
    pendingCount: sync.queue.length,
  });
}

function closeSettings() {
  listeningAction = null;
  settingsModalEl.classList.add('hidden');
  if (settingsReturnTarget === 'pause') {
    pauseModalEl.classList.remove('hidden');
  }
}

// ---------- Wire Main Menu & Modal Buttons ----------
document.getElementById('btn-play').addEventListener('click', () => {
  soundEngine.unlock();
  soundEngine.playUiClick();
  startGame();
});

document.getElementById('btn-menu-switch-car').addEventListener('click', () => {
  soundEngine.unlock();
  soundEngine.playUiClick();
  renderGarage();
  garageModalEl.classList.remove('hidden');
});

document.getElementById('btn-garage').addEventListener('click', () => {
  soundEngine.unlock();
  soundEngine.playUiClick();
  renderGarage();
  garageModalEl.classList.remove('hidden');
});

document.getElementById('btn-close-garage').addEventListener('click', () => {
  soundEngine.playUiClick();
  garageModalEl.classList.add('hidden');
});

document.getElementById('btn-edit-difficulty').addEventListener('click', () => {
  soundEngine.unlock();
  soundEngine.playUiClick();
  openSettings('menu', 'difficulty');
});

for (const pill of [...menuDiffPills, ...modalDiffPills]) {
  pill.addEventListener('click', () => {
    soundEngine.unlock();
    soundEngine.playUiClick();
    sync.updateSettings({ difficultyMode: pill.dataset.diffMode });
    renderMenuAndSettings({
      profile: sync.getProfile(),
      status: sync.status,
      pendingCount: sync.queue.length,
    });
  });
}

document.getElementById('btn-menu-controller').addEventListener('click', () => {
  soundEngine.unlock();
  soundEngine.playUiClick();
  openSettings('menu', 'controller');
});

document.getElementById('btn-settings').addEventListener('click', () => {
  soundEngine.unlock();
  soundEngine.playUiClick();
  openSettings('menu', 'audio');
});

for (const tabBtn of tabBtns) {
  tabBtn.addEventListener('click', () => {
    soundEngine.playUiClick();
    listeningAction = null;
    setActiveSettingsTab(tabBtn.dataset.tab);
    renderMenuAndSettings({
      profile: sync.getProfile(),
      status: sync.status,
      pendingCount: sync.queue.length,
    });
  });
}

document.getElementById('btn-close-settings').addEventListener('click', () => {
  soundEngine.playUiClick();
  closeSettings();
});

// Settings toggles & test buttons wired directly to Web Audio
toggleSoundEl.addEventListener('change', (e) => {
  sync.updateSettings({ soundEnabled: e.target.checked });
  if (e.target.checked) {
    soundEngine.unlock();
    soundEngine.playUiClick();
  }
});

toggleBoostSfxEl.addEventListener('change', (e) => {
  soundEngine.unlock();
  sync.updateSettings({ boostSfx: e.target.checked });
  if (e.target.checked) soundEngine.playDashBoost();
});

toggleCoinSfxEl.addEventListener('change', (e) => {
  soundEngine.unlock();
  sync.updateSettings({ coinSfx: e.target.checked });
  if (e.target.checked) {
    soundEngine.playCoinPing(settingsCoinTestCombo);
    settingsCoinTestCombo = (settingsCoinTestCombo + 1) % 8;
  }
});

toggleImpactSfxEl.addEventListener('change', (e) => {
  soundEngine.unlock();
  sync.updateSettings({ impactSfx: e.target.checked });
  if (e.target.checked) soundEngine.playImpact();
});

document.getElementById('btn-test-boost').addEventListener('click', () => {
  soundEngine.unlock();
  soundEngine.playDashBoost();
});

document.getElementById('btn-test-coin').addEventListener('click', () => {
  soundEngine.unlock();
  soundEngine.playCoinPing(settingsCoinTestCombo);
  settingsCoinTestCombo = (settingsCoinTestCombo + 1) % 10;
});

document.getElementById('btn-test-impact').addEventListener('click', () => {
  soundEngine.unlock();
  soundEngine.playImpact();
});

function bindTuningSlider(inputEl, labelEl, settingKey) {
  inputEl.addEventListener('input', (e) => {
    const value = Number(e.target.value);
    labelEl.textContent = `${value.toFixed(2)}x`;
    sync.updateSettings({ [settingKey]: value });
  });
}

bindTuningSlider(rangeSpeedScaleEl, speedScaleLabelEl, 'speedScale');
bindTuningSlider(rangeThrottleEl, throttleLabelEl, 'throttleResponse');
bindTuningSlider(rangeBrakeEl, brakeLabelEl, 'brakePower');
bindTuningSlider(rangeSensitivityEl, sensitivityLabelEl, 'steerSensitivity');
bindTuningSlider(rangeBoostPowerEl, boostPowerLabelEl, 'boostPower');

selectOnScreenControllerEl.addEventListener('change', (e) => {
  sync.updateSettings({ onScreenController: e.target.value });
  touchControlsEl.dataset.mode = e.target.value;
});

selectMobileStyleEl.addEventListener('change', (e) => {
  sync.updateSettings({ mobileControlStyle: e.target.value });
  touchControlsEl.dataset.style = e.target.value;
});

selectMobileLayoutEl.addEventListener('change', (e) => {
  sync.updateSettings({ mobileLayout: e.target.value });
  touchControlsEl.dataset.layout = e.target.value;
});

selectMobileSizeEl.addEventListener('change', (e) => {
  sync.updateSettings({ mobileButtonSize: e.target.value });
  touchControlsEl.dataset.size = e.target.value;
});

for (const [btn, mode] of [
  [btnProfileDesktop, 'desktop'],
  [btnProfileMobile, 'mobile'],
]) {
  btn.addEventListener('click', () => {
    soundEngine.playUiClick();
    listeningAction = null;
    controllerProfileView = mode;
    renderMenuAndSettings({
      profile: sync.getProfile(),
      status: sync.status,
      pendingCount: sync.queue.length,
    });
  });
}

for (const btn of keybindButtons) {
  btn.addEventListener('click', () => {
    soundEngine.playUiClick();
    const action = btn.dataset.action;
    listeningAction = listeningAction === action ? null : action;
    renderMenuAndSettings({
      profile: sync.getProfile(),
      status: sync.status,
      pendingCount: sync.queue.length,
    });
  });
}

document.getElementById('btn-reset-controller').addEventListener('click', () => {
  soundEngine.playUiClick();
  listeningAction = null;
  sync.updateSettings({
    speedScale: 1.0,
    throttleResponse: 1.0,
    brakePower: 1.0,
    steerSensitivity: 1.0,
    boostPower: 1.0,
    onScreenController: 'auto',
    mobileControlStyle: 'both',
    mobileLayout: 'right-handed',
    mobileButtonSize: 'normal',
    keybinds: createDefaultKeybinds(),
  });
  renderMenuAndSettings({
    profile: sync.getProfile(),
    status: sync.status,
    pendingCount: sync.queue.length,
  });
});

function bindDifficultySlider(inputEl, labelEl, fieldKey, isInt = false) {
  inputEl.addEventListener('input', (e) => {
    const val = isInt ? Math.round(Number(e.target.value)) : Number(e.target.value);
    labelEl.textContent = isInt
      ? `${val} ${val === 1 ? 'life' : 'lives'}`
      : `${val.toFixed(2)}x`;
    const activeMode = sync.getSettings().difficultyMode || 'normal';
    sync.updateSettings({
      difficultyConfigs: {
        [activeMode]: { [fieldKey]: val },
      },
    });
  });
}

bindDifficultySlider(rangeDiffLivesEl, diffLivesLabelEl, 'lives', true);
bindDifficultySlider(rangeDiffDensityEl, diffDensityLabelEl, 'trafficDensity');
bindDifficultySlider(rangeDiffSpeedEl, diffSpeedLabelEl, 'trafficSpeed');
bindDifficultySlider(rangeDiffRampEl, diffRampLabelEl, 'rampRate');
bindDifficultySlider(rangeDiffLaneEl, diffLaneLabelEl, 'laneActivity');

document.getElementById('btn-reset-difficulty').addEventListener('click', () => {
  soundEngine.playUiClick();
  const activeMode = sync.getSettings().difficultyMode || 'normal';
  const defaults = createDefaultDifficultyConfigs();
  sync.updateSettings({
    difficultyConfigs: {
      [activeMode]: { ...(defaults[activeMode] || defaults.normal) },
    },
  });
  renderMenuAndSettings({
    profile: sync.getProfile(),
    status: sync.status,
    pendingCount: sync.queue.length,
  });
});

toggleShakeEl.addEventListener('change', (e) => {
  sync.updateSettings({ screenShake: e.target.checked });
});

selectCityDetailEl.addEventListener('change', (e) => {
  sync.updateSettings({ cityDetail: e.target.value });
});

// Two-step Reset Profile confirmation
btnResetPrompt.addEventListener('click', () => {
  soundEngine.playUiClick();
  btnResetPrompt.classList.add('hidden');
  resetConfirmGroup.classList.remove('hidden');
});

document.getElementById('btn-reset-cancel').addEventListener('click', () => {
  soundEngine.playUiClick();
  resetConfirmGroup.classList.add('hidden');
  btnResetPrompt.classList.remove('hidden');
});

document.getElementById('btn-reset-confirm').addEventListener('click', () => {
  soundEngine.playUiClick();
  sync.resetProfile({ preserveSettings: true });
  resetConfirmGroup.classList.add('hidden');
  btnResetPrompt.classList.remove('hidden');
});

// HUD & Pause buttons
btnHudMute.addEventListener('click', () => {
  const current = sync.getSettings().soundEnabled;
  sync.updateSettings({ soundEnabled: !current });
  if (!current) {
    soundEngine.unlock();
    soundEngine.playUiClick();
  }
});

document.getElementById('btn-hud-pause').addEventListener('click', () => {
  if (game.mode === 'playing') {
    soundEngine.playUiClick();
    game.pause();
    pauseModalEl.classList.remove('hidden');
  }
});

document.getElementById('btn-resume').addEventListener('click', () => {
  soundEngine.playUiClick();
  pauseModalEl.classList.add('hidden');
  game.resume();
});

document.getElementById('btn-pause-controller').addEventListener('click', () => {
  soundEngine.playUiClick();
  pauseModalEl.classList.add('hidden');
  openSettings('pause', 'controller');
});

document.getElementById('btn-pause-settings').addEventListener('click', () => {
  soundEngine.playUiClick();
  pauseModalEl.classList.add('hidden');
  openSettings('pause', 'audio');
});

document.getElementById('btn-quit-run').addEventListener('click', () => {
  soundEngine.playUiClick();
  openMenu();
});

document.getElementById('btn-retry').addEventListener('click', () => {
  soundEngine.playUiClick();
  startGame();
});

document.getElementById('btn-gameover-menu').addEventListener('click', () => {
  soundEngine.playUiClick();
  openMenu();
});

// ---------- Keyboard Controls ----------
window.addEventListener('keydown', (e) => {
  if (listeningAction) {
    e.preventDefault();
    e.stopPropagation();
    if (e.code === 'Escape') {
      listeningAction = null;
    } else if (/^[A-Za-z0-9]{1,24}$/.test(e.code)) {
      const currentBinds = {
        ...createDefaultKeybinds(),
        ...(sync.getSettings().keybinds || {}),
      };
      const prevCode = currentBinds[listeningAction];
      for (const [act, assigned] of Object.entries(currentBinds)) {
        if (act !== listeningAction && assigned === e.code) {
          currentBinds[act] = prevCode;
        }
      }
      currentBinds[listeningAction] = e.code;
      listeningAction = null;
      sync.updateSettings({ keybinds: currentBinds });
      soundEngine.playUiClick();
    }
    renderMenuAndSettings({
      profile: sync.getProfile(),
      status: sync.status,
      pendingCount: sync.queue.length,
    });
    return;
  }

  const boundKeys = Object.values(sync.getSettings().keybinds || {});
  if (
    game.mode === 'playing' &&
    (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code) ||
      boundKeys.includes(e.code))
  ) {
    e.preventDefault();
  }

  soundEngine.unlock();
  game.setKey(e.code, true);

  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (!settingsModalEl.classList.contains('hidden')) {
      closeSettings();
      return;
    }
    if (!garageModalEl.classList.contains('hidden')) {
      garageModalEl.classList.add('hidden');
      return;
    }
    if (game.mode === 'playing') {
      game.pause();
      pauseModalEl.classList.remove('hidden');
    } else if (game.mode === 'paused') {
      pauseModalEl.classList.add('hidden');
      game.resume();
    }
  }
});

window.addEventListener('keyup', (e) => {
  game.setKey(e.code, false);
});

window.addEventListener('blur', () => {
  game.keys.clear();
  game.setTouchSteer(0);
  game.setTouchThrottle(false);
  game.setTouchBrake(false);
  game.setTouchBoost(false);
  game.setPointerSteer(false);
});

// ---------- Touch & Pointer Controls ----------
function bindHoldButton(btn, onDown, onUp) {
  const start = (e) => {
    e.preventDefault();
    soundEngine.unlock();
    btn.classList.add('pressed');
    onDown();
  };
  const end = (e) => {
    e.preventDefault();
    btn.classList.remove('pressed');
    onUp();
  };
  btn.addEventListener('pointerdown', start);
  btn.addEventListener('pointerup', end);
  btn.addEventListener('pointercancel', end);
  btn.addEventListener('pointerleave', end);
}

bindHoldButton(
  document.getElementById('btn-touch-left'),
  () => game.setTouchSteer(-1),
  () => game.setTouchSteer(0)
);
bindHoldButton(
  document.getElementById('btn-touch-right'),
  () => game.setTouchSteer(1),
  () => game.setTouchSteer(0)
);
bindHoldButton(
  document.getElementById('btn-touch-brake'),
  () => game.setTouchBrake(true),
  () => game.setTouchBrake(false)
);
bindHoldButton(
  document.getElementById('btn-touch-throttle'),
  () => game.setTouchThrottle(true),
  () => game.setTouchThrottle(false)
);
bindHoldButton(
  document.getElementById('btn-touch-boost'),
  () => game.setTouchBoost(true),
  () => game.setTouchBoost(false)
);

canvas.addEventListener('pointerdown', (e) => {
  if (game.mode !== 'playing') return;
  soundEngine.unlock();
  game.setPointerSteer(true, e.clientX, e.pointerType);
});

canvas.addEventListener('pointermove', (e) => {
  if (game.mode !== 'playing' || !game.pointerActive) return;
  game.setPointerSteer(true, e.clientX, e.pointerType);
});

window.addEventListener('pointerup', () => {
  game.setPointerSteer(false);
});

mobileMediaQuery.addEventListener('change', () => {
  controllerProfileView = isMobileDevice() ? 'mobile' : 'desktop';
  renderMenuAndSettings({
    profile: sync.getProfile(),
    status: sync.status,
    pendingCount: sync.queue.length,
  });
});

window.addEventListener('resize', () => {
  game.resize();
});

// ---------- Boot Application ----------
sync.subscribe(renderMenuAndSettings);
game.setMenuMode();
game.startLoop();
sync.init();
