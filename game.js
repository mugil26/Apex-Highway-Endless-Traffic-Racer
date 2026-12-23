import {
  createDefaultDifficultyConfigs,
  createDefaultKeybinds,
  getCarById,
  resolveCarPaint,
} from './cars-data.js';
import { drawPlayerCar, drawTrafficCar, roundedRectPath } from './cars.js';

const DEFAULT_PRIMARY_KEYS = createDefaultKeybinds();
const DEFAULT_COMPANION_KEYS = {
  steerLeft: ['KeyA'],
  steerRight: ['KeyD'],
  throttle: ['KeyW'],
  brake: ['KeyS'],
  boost: ['ShiftLeft', 'ShiftRight'],
};

const TRAFFIC_VARIANTS = [
  { variant: 'sedan', w: 42, h: 80, colors: ['#cbd5e1', '#38bdf8', '#3b82f6', '#ef4444', '#f8fafc'], weight: 30 },
  { variant: 'sport', w: 42, h: 82, colors: ['#ef4444', '#f97316', '#38bdf8', '#a855f7'], weight: 16 },
  { variant: 'taxi', w: 42, h: 80, colors: ['#facc15'], weight: 12 },
  { variant: 'suv', w: 46, h: 88, colors: ['#94a3b8', '#22c55e', '#f59e0b', '#e2e8f0'], weight: 18 },
  { variant: 'van', w: 46, h: 94, colors: ['#f8fafc', '#2563eb', '#14b8a6'], weight: 12 },
  { variant: 'truck', w: 52, h: 132, colors: ['#ef4444', '#2563eb', '#f59e0b'], weight: 12 },
];

const BUILDING_PALETTES = [
  { wall: '#1e293b', roof: '#334155', accent: '#38bdf8' },
  { wall: '#1f2437', roof: '#2d354f', accent: '#f59e0b' },
  { wall: '#262133', roof: '#38304c', accent: '#a855f7' },
  { wall: '#1b262c', roof: '#2c3e47', accent: '#10b981' },
];

function randRange(min, max) {
  return min + Math.random() * (max - min);
}

function pickWeightedVariant() {
  const total = TRAFFIC_VARIANTS.reduce((sum, item) => sum + item.weight, 0);
  let r = Math.random() * total;
  for (const item of TRAFFIC_VARIANTS) {
    r -= item.weight;
    if (r <= 0) return item;
  }
  return TRAFFIC_VARIANTS[0];
}

export class TrafficRacerGame {
  constructor({ canvas, soundEngine, getProfile, onHudUpdate, onGameOver }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.soundEngine = soundEngine;
    this.getProfile = getProfile;
    this.onHudUpdate = onHudUpdate;
    this.onGameOver = onGameOver;

    this.width = 960;
    this.height = 720;
    this.dpr = 1;

    this.mode = 'menu'; // 'menu' | 'playing' | 'paused' | 'crashing' | 'gameover'
    this.rafId = null;
    this.lastFrameAt = 0;
    this.globalTime = 0;
    this.crashTimer = 0;

    // Road layout metrics (recomputed on resize)
    this.laneCount = 4;
    this.laneWidth = 88;
    this.roadWidth = 352;
    this.curbWidth = 16;
    this.roadLeft = 304;
    this.roadRight = 656;

    // Controls state
    this.keys = new Set();
    this.touchSteer = 0; // -1..1
    this.touchThrottle = false;
    this.touchBrake = false;
    this.touchBoost = false;
    this.pointerActive = false;
    this.pointerTargetX = null;

    // Run state
    this.player = null;
    this.traffic = [];
    this.coins = [];
    this.particles = [];
    this.popups = [];
    this.scenery = [];
    this.gantries = [];
    this.speckles = [];

    this.roadScroll = 0;
    this.spawnTimer = 0;
    this.coinTimer = 0;
    this.gantryCooldown = 0;
    this.shakeIntensity = 0;
    this.hudSyncAccumulator = 0;
    this.middleCampTimer = 0;
    this.middleCrossCooldown = 2.0;

    this.runStats = {
      score: 0,
      distance: 0,
      coins: 0,
      overtakes: 0,
      nearMisses: 0,
      timeDriven: 0,
      speedKmh: 0,
      boostEnergy: 100,
      boosting: false,
      lives: 2,
      maxLives: 2,
    };

    this.coinComboStep = 0;
    this.lastCoinAt = -10;
    this.wasBoosting = false;

    this.resize();
    this.#initWorldDecor();
    this.#resetPlayer();

    if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.canvas.parentElement);
    }
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const w = Math.max(320, Math.floor(rect.width));
    const h = Math.max(460, Math.floor(rect.height));
    const dpr = Math.min(3, window.devicePixelRatio || 1);

    this.width = w;
    this.height = h;
    this.dpr = dpr;

    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.imageSmoothingQuality = 'high';

    // Keep 4 lanes wide, crisp, and legible across desktop and mobile
    this.laneWidth = w >= 960 ? 96 : w >= 600 ? 88 : Math.max(58, Math.floor((w - 56) / 4));
    this.roadWidth = this.laneWidth * this.laneCount;
    this.curbWidth = w >= 600 ? 16 : 12;
    this.roadLeft = Math.floor((w - this.roadWidth) / 2);
    this.roadRight = this.roadLeft + this.roadWidth;

    if (this.player) {
      const yFactor = w < 600 ? 0.72 : 0.79;
      this.player.y = Math.min(h - (w < 600 ? 115 : 90), h * yFactor);
      this.player.x = Math.max(
        this.roadLeft + this.player.w * 0.55,
        Math.min(this.roadRight - this.player.w * 0.55, this.player.x)
      );
    }

    this.#initWorldDecor();
  }

  #laneCenter(laneIndex) {
    return this.roadLeft + this.laneWidth * (laneIndex + 0.5);
  }

  #dividerX(dividerIndex) {
    // dividerIndex: 0 = 0|1, 1 = middle line 1|2, 2 = 2|3
    return this.roadLeft + this.laneWidth * (dividerIndex + 1);
  }

  #isPlayerInMiddleLine() {
    return (
      this.mode === 'playing' &&
      Boolean(this.player) &&
      Math.abs(this.player.x - this.#dividerX(1)) < this.laneWidth * 0.3
    );
  }

  #initWorldDecor() {
    this.speckles = [];
    for (let i = 0; i < 75; i += 1) {
      this.speckles.push({
        x: Math.random() * this.roadWidth,
        y: Math.random() * this.height,
        size: 1 + Math.random() * 1.8,
        alpha: 0.06 + Math.random() * 0.12,
      });
    }

    this.scenery = [];
    const blockStep = 145;
    for (let y = -180; y < this.height + 220; y += blockStep) {
      this.#spawnSceneryRow(y);
    }
  }

  #spawnSceneryRow(y) {
    const leftSpace = this.roadLeft - this.curbWidth - 28;
    const rightSpace = this.width - (this.roadRight + this.curbWidth + 28);

    if (leftSpace > 24) {
      this.scenery.push(this.#makeSceneryItem('left', y, leftSpace));
    }
    if (rightSpace > 24) {
      this.scenery.push(this.#makeSceneryItem('right', y, rightSpace));
    }
  }

  #makeSceneryItem(side, y, availableSpace) {
    const isTree = Math.random() < 0.34;
    if (isTree || availableSpace < 54) {
      const radius = Math.min(26, Math.max(14, availableSpace * 0.25));
      const offset = randRange(radius + 8, Math.max(radius + 10, availableSpace - radius - 8));
      const x =
        side === 'left'
          ? this.roadLeft - this.curbWidth - 24 - offset
          : this.roadRight + this.curbWidth + 24 + offset;
      return {
        kind: 'tree',
        side,
        x,
        y: y + randRange(-20, 20),
        r: radius,
        shade: Math.random(),
      };
    }

    const w = randRange(Math.min(58, availableSpace * 0.45), Math.min(130, availableSpace * 0.85));
    const h = randRange(75, 130);
    const gapFromSidewalk = randRange(12, Math.max(14, availableSpace - w - 10));
    const x =
      side === 'left'
        ? this.roadLeft - this.curbWidth - 24 - gapFromSidewalk - w
        : this.roadRight + this.curbWidth + 24 + gapFromSidewalk;

    const palette = BUILDING_PALETTES[Math.floor(Math.random() * BUILDING_PALETTES.length)];
    return {
      kind: 'building',
      side,
      x,
      y: y - h * 0.5,
      w,
      h,
      palette,
      hasHelipad: Math.random() < 0.16 && w > 75 && h > 95,
      windowSeed: Math.random() * 10,
    };
  }

  #getActiveDifficulty() {
    const s = this.getProfile().settings || {};
    const mode = s.difficultyMode || 'normal';
    const defaults = createDefaultDifficultyConfigs();
    const fallback = defaults[mode] || defaults.normal;
    const custom = s.difficultyConfigs?.[mode] || {};
    return { mode, ...fallback, ...custom };
  }

  #resetPlayer() {
    const profile = this.getProfile();
    const carSpec = getCarById(profile.selectedCar);
    const diff = this.#getActiveDifficulty();
    const startingLives = Math.max(1, Math.min(5, Math.round(diff.lives || 2)));
    const yFactor = this.width < 600 ? 0.72 : 0.79;
    this.player = {
      x: this.#laneCenter(1) + this.laneWidth * 0.5,
      y: Math.min(this.height - (this.width < 600 ? 115 : 90), this.height * yFactor),
      w: 44,
      h: 86,
      vx: 0,
      angle: 0,
      speed: carSpec.tuning.cruiseSpeed,
      boostEnergy: 100,
      boosting: false,
      braking: false,
      lives: startingLives,
      maxLives: startingLives,
      invulnTimer: 0,
      spec: carSpec,
      color: resolveCarPaint(carSpec, profile.selectedColor),
    };
  }

  startLoop() {
    if (this.rafId !== null) return;
    this.lastFrameAt = performance.now();
    const tick = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameAt) / 1000));
      this.lastFrameAt = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  startNewRun() {
    this.#resetPlayer();
    this.traffic = [];
    this.coins = [];
    this.particles = [];
    this.popups = [];
    this.gantries = [];
    this.spawnTimer = 0.45;
    this.coinTimer = 1.2;
    this.gantryCooldown = 3.0;
    this.shakeIntensity = 0;
    this.crashTimer = 0;
    this.coinComboStep = 0;
    this.lastCoinAt = -10;
    this.wasBoosting = false;
    this.pointerTargetX = null;
    this.middleCampTimer = 0;
    this.middleCrossCooldown = 2.0;

    this.runStats = {
      score: 0,
      distance: 0,
      coins: 0,
      overtakes: 0,
      nearMisses: 0,
      timeDriven: 0,
      speedKmh: Math.round(this.player.speed * 0.24),
      boostEnergy: 100,
      boosting: false,
      lives: this.player.lives,
      maxLives: this.player.maxLives,
    };

    // Seed 2 initial distant traffic cars so highway feels alive immediately
    this.#spawnTrafficCar(-120, 0);
    this.#spawnTrafficCar(-360, 2);

    this.mode = 'playing';
    this.onHudUpdate({ ...this.runStats });
  }

  setMenuMode() {
    this.mode = 'menu';
    this.#resetPlayer();
    this.traffic = [];
    this.coins = [];
    this.particles = [];
    this.popups = [];
    this.shakeIntensity = 0;
    this.#spawnTrafficCar(140, 0);
    this.#spawnTrafficCar(310, 3);
  }

  pause() {
    if (this.mode === 'playing') {
      this.mode = 'paused';
    }
  }

  resume() {
    if (this.mode === 'paused') {
      this.mode = 'playing';
      this.lastFrameAt = performance.now();
    }
  }

  setKey(code, pressed) {
    if (pressed) {
      this.keys.add(code);
    } else {
      this.keys.delete(code);
    }
  }

  setTouchSteer(val) {
    this.touchSteer = Math.max(-1, Math.min(1, val));
  }

  setTouchThrottle(active) {
    this.touchThrottle = Boolean(active);
  }

  setTouchBrake(active) {
    this.touchBrake = Boolean(active);
  }

  setTouchBoost(active) {
    this.touchBoost = Boolean(active);
  }

  #isActionPressed(action, keybinds) {
    const activeBinds = keybinds || DEFAULT_PRIMARY_KEYS;
    const bound = activeBinds[action] || DEFAULT_PRIMARY_KEYS[action];
    if (this.keys.has(bound)) return true;

    if (bound === DEFAULT_PRIMARY_KEYS[action]) {
      const assignedKeys = new Set(Object.values(activeBinds));
      for (const companion of DEFAULT_COMPANION_KEYS[action] || []) {
        if (!assignedKeys.has(companion) && this.keys.has(companion)) {
          return true;
        }
      }
    }
    return false;
  }

  setPointerSteer(active, clientX = null, pointerType = 'mouse') {
    if (
      active &&
      pointerType === 'touch' &&
      this.getProfile().settings?.mobileControlStyle === 'buttons'
    ) {
      this.pointerActive = false;
      this.pointerTargetX = null;
      return;
    }
    this.pointerActive = active;
    if (!active || clientX === null) {
      this.pointerTargetX = null;
      return;
    }
    const rect = this.canvas.getBoundingClientRect();
    this.pointerTargetX = clientX - rect.left;
  }

  update(dt) {
    if (this.mode === 'paused' || this.mode === 'gameover') {
      return;
    }

    this.globalTime += dt;

    if (this.mode === 'crashing') {
      this.crashTimer -= dt;
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 26);
      this.#updateParticles(dt);
      this.#updatePopups(dt);
      if (this.crashTimer <= 0) {
        this.mode = 'gameover';
        this.onGameOver({
          score: Math.floor(this.runStats.score),
          coinsEarned: this.runStats.coins,
          distance: Math.round(this.runStats.distance * 10) / 10,
          overtakes: this.runStats.overtakes,
          nearMisses: this.runStats.nearMisses,
          timeDriven: Math.round(this.runStats.timeDriven * 10) / 10,
        });
      }
      return;
    }

    if (this.mode === 'menu') {
      // Gentle attract-mode scrolling highway behind main menu
      const ambientSpeed = 290;
      this.roadScroll += ambientSpeed * dt;
      this.#updateScenery(ambientSpeed, dt);
      this.#updateSpeckles(ambientSpeed, dt);
      for (const car of this.traffic) {
        car.y += (ambientSpeed - car.speed * 0.5) * dt;
        if (car.y > this.height + 160) {
          car.y = -180;
          car.lane = Math.floor(Math.random() * this.laneCount);
          car.x = this.#laneCenter(car.lane);
        }
      }
      return;
    }

    // Active gameplay update
    const profile = this.getProfile();
    const settings = profile.settings;
    const keybinds = settings.keybinds;
    const tuning = this.player.spec.tuning;

    const speedScale = settings.speedScale || 1.0;
    const throttleResponse = settings.throttleResponse || 1.0;
    const brakePower = settings.brakePower || 1.0;
    const boostPower = settings.boostPower || 1.0;

    // 1. Speed, Throttle, Brake & Dash Boost
    const accelPressed = this.#isActionPressed('throttle', keybinds) || this.touchThrottle;
    const brakePressed = this.#isActionPressed('brake', keybinds) || this.touchBrake;
    const boostRequested =
      this.#isActionPressed('boost', keybinds) || this.touchBoost;

    if (boostRequested) {
      if (this.player.boosting && this.player.boostEnergy > 1) {
        this.player.boosting = true;
      } else if (!this.player.boosting && this.player.boostEnergy >= 18) {
        this.player.boosting = true;
      } else {
        this.player.boosting = false;
      }
    } else {
      this.player.boosting = false;
    }

    if (this.player.boosting && !this.wasBoosting) {
      this.soundEngine.playDashBoost();
      this.#spawnBoostBurst();
    }
    this.wasBoosting = this.player.boosting;

    const diff = this.#getActiveDifficulty();

    // Difficulty ramps smoothly with distance driven, scaled by selected difficulty mode
    const difficultyBonus = Math.min(260, this.runStats.distance * 0.045 * diff.rampRate);

    const scaledCruise = tuning.cruiseSpeed * speedScale + difficultyBonus * 0.7;
    const scaledMax = tuning.maxSpeed * speedScale + difficultyBonus * 0.65;
    const boostDelta = (tuning.boostSpeed - tuning.maxSpeed) * boostPower;
    const scaledBoost = scaledMax + boostDelta;

    let targetSpeed = scaledCruise;
    this.player.braking = false;

    if (this.player.boosting) {
      targetSpeed = scaledBoost;
      this.player.boostEnergy = Math.max(0, this.player.boostEnergy - tuning.boostDrainRate * dt);
      if (this.player.boostEnergy <= 0.5) {
        this.player.boosting = false;
      }
      if (Math.random() < 0.75) {
        this.#spawnNitroParticle();
      }
    } else {
      this.player.boostEnergy = Math.min(
        100,
        this.player.boostEnergy + tuning.boostRechargeRate * 0.65 * dt
      );
      if (accelPressed) {
        targetSpeed = scaledMax;
      } else if (brakePressed) {
        targetSpeed = Math.max(150, Math.round(360 - 90 * brakePower));
        this.player.braking = true;
      }
    }

    const speedLerp = this.player.boosting
      ? 7.5 * (0.65 + 0.35 * boostPower)
      : brakePressed
        ? 6.5 * brakePower
        : accelPressed
          ? 3.8 * throttleResponse
          : 2.8 * (0.7 + 0.3 * throttleResponse);
    this.player.speed += (targetSpeed - this.player.speed) * Math.min(1, speedLerp * dt);

    // 2. Steering
    let steerInput = 0;
    if (this.#isActionPressed('steerLeft', keybinds)) steerInput -= 1;
    if (this.#isActionPressed('steerRight', keybinds)) steerInput += 1;
    if (steerInput === 0 && this.touchSteer !== 0) {
      steerInput = this.touchSteer;
    }

    const sensitivity = settings.steerSensitivity || 1.0;
    const maxSteerVel = tuning.steerSpeed * sensitivity;
    const steerSnap = 14 * (0.65 + 0.35 * sensitivity);

    if (steerInput !== 0) {
      const desiredVx = steerInput * maxSteerVel;
      this.player.vx += (desiredVx - this.player.vx) * Math.min(1, steerSnap * dt);
    } else if (this.pointerActive && this.pointerTargetX !== null) {
      const dx = this.pointerTargetX - this.player.x;
      const desiredVx = Math.max(-maxSteerVel, Math.min(maxSteerVel, dx * 7.5 * sensitivity));
      this.player.vx += (desiredVx - this.player.vx) * Math.min(1, 16 * dt);
    } else {
      this.player.vx *= Math.pow(0.001, dt);
      if (Math.abs(this.player.vx) < 4) this.player.vx = 0;
    }

    this.player.x += this.player.vx * dt;
    this.player.angle = Math.max(-0.22, Math.min(0.22, this.player.vx * 0.00048));

    // Curb edge bounds & curb bump cue
    const minX = this.roadLeft + this.player.w * 0.5 + 3;
    const maxX = this.roadRight - this.player.w * 0.5 - 3;
    if (this.player.x <= minX) {
      this.player.x = minX;
      if (this.player.vx < -40) {
        this.soundEngine.playCurbBump();
        this.shakeIntensity = Math.max(this.shakeIntensity, 2.5);
      }
      this.player.vx = 0;
    } else if (this.player.x >= maxX) {
      this.player.x = maxX;
      if (this.player.vx > 40) {
        this.soundEngine.playCurbBump();
        this.shakeIntensity = Math.max(this.shakeIntensity, 2.5);
      }
      this.player.vx = 0;
    }

    // 3. Scroll world & accumulate distance/time/score
    const worldSpeed = this.player.speed;
    this.roadScroll += worldSpeed * dt;

    // 1 meter ~ 14 pixels of road scroll
    const deltaMeters = (worldSpeed * dt) / 14;
    this.runStats.distance += deltaMeters;
    this.runStats.timeDriven += dt;
    this.runStats.score += deltaMeters * (this.player.boosting ? 2.8 : 1.6);
    this.runStats.speedKmh = Math.round(worldSpeed * 0.24);
    this.runStats.boostEnergy = this.player.boostEnergy;
    this.runStats.boosting = this.player.boosting;

    this.#updateScenery(worldSpeed, dt);
    this.#updateSpeckles(worldSpeed, dt);
    this.#updateGantries(worldSpeed, dt);

    if (this.#isPlayerInMiddleLine()) {
      this.middleCampTimer += dt;
    } else {
      this.middleCampTimer = 0;
    }
    this.middleCrossCooldown = Math.max(0, this.middleCrossCooldown - dt);

    // 4. Spawn traffic & coins
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.#trySpawnTrafficWave(diff);
      const speedFactor = Math.max(0.42, 1.0 - (worldSpeed - 500) / 1650);
      const densityDivisor = Math.max(0.5, diff.trafficDensity || 1.0);
      this.spawnTimer = (randRange(0.48, 0.92) * speedFactor) / densityDivisor;
    }

    this.coinTimer -= dt;
    if (this.coinTimer <= 0) {
      this.#trySpawnCoinLine();
      this.coinTimer = randRange(1.6, 2.9);
    }

    // 5. Update traffic AI, overtakes, near-misses, and collision
    if (this.player.invulnTimer > 0) {
      this.player.invulnTimer = Math.max(0, this.player.invulnTimer - dt);
    }

    const hitCar = this.#updateTraffic(worldSpeed, dt);
    if (hitCar) {
      if (this.player.lives > 1) {
        this.player.lives -= 1;
        this.player.invulnTimer = 1.8;
        this.player.boosting = false;
        this.player.speed = Math.max(260, this.player.speed * 0.65);
        this.runStats.lives = this.player.lives;
        hitCar.collided = true;

        this.soundEngine.playImpact();
        if (settings.screenShake) {
          this.shakeIntensity = Math.max(this.shakeIntensity, 12);
        }
        const hitX = (this.player.x + hitCar.x) / 2;
        const hitY = (this.player.y + hitCar.y) / 2;
        this.#spawnSparks(hitX, hitY, '#fb923c', 18);
        this.popups.push({
          x: this.player.x,
          y: this.player.y - 42,
          text: '1 LIFE LEFT!',
          color: '#fb923c',
          life: 1.1,
          maxLife: 1.1,
        });
        this.onHudUpdate({ ...this.runStats });
      } else {
        this.player.lives = 0;
        this.runStats.lives = 0;
        this.#triggerCrash();
        return;
      }
    }

    // 6. Update coins
    this.#updateCoins(worldSpeed, dt);

    // 7. Particles, popups, camera shake
    this.#updateParticles(dt);
    this.#updatePopups(dt);
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 16);

    // Throttle DOM HUD updates to ~20Hz for ultra-smooth Canvas framerate
    this.hudSyncAccumulator += dt;
    if (this.hudSyncAccumulator >= 0.05) {
      this.hudSyncAccumulator = 0;
      this.onHudUpdate({ ...this.runStats });
    }
  }

  #updateScenery(worldSpeed, dt) {
    for (const item of this.scenery) {
      item.y += worldSpeed * dt;
    }
    this.scenery = this.scenery.filter((item) => item.y < this.height + 240);

    let topMostY = this.height;
    for (const item of this.scenery) {
      if (item.y < topMostY) topMostY = item.y;
    }

    while (topMostY > -200) {
      topMostY -= 145;
      this.#spawnSceneryRow(topMostY);
    }
  }

  #updateSpeckles(worldSpeed, dt) {
    for (const s of this.speckles) {
      s.y += worldSpeed * dt;
      if (s.y > this.height) {
        s.y -= this.height + 10;
        s.x = Math.random() * this.roadWidth;
      }
    }
  }

  #updateGantries(worldSpeed, dt) {
    this.gantryCooldown -= dt;
    if (this.gantryCooldown <= 0) {
      const labels = ['APEX EXPWY', 'DOWNTOWN', 'METRO LOOP', 'HARBOR TUNNEL'];
      this.gantries.push({
        y: -80,
        label: labels[Math.floor(Math.random() * labels.length)],
      });
      this.gantryCooldown = randRange(5.5, 9.5);
    }

    for (const g of this.gantries) {
      g.y += worldSpeed * dt;
    }
    this.gantries = this.gantries.filter((g) => g.y < this.height + 100);
  }

  #spawnTrafficCar(y, lane, { straddleDivider = null, trafficSpeedScale = null } = {}) {
    const diff = trafficSpeedScale === null ? this.#getActiveDifficulty() : { trafficSpeed: trafficSpeedScale, laneActivity: 1.0 };
    const spec = pickWeightedVariant();
    const color = spec.colors[Math.floor(Math.random() * spec.colors.length)];
    // Faster lanes on the left, heavier slower vehicles on the right
    const laneBaseSpeed = [335, 295, 255, 220][lane] || 260;
    const speedOffset = spec.variant === 'truck' ? -45 : randRange(-25, 35);
    const x =
      straddleDivider !== null
        ? this.#dividerX(straddleDivider)
        : this.#laneCenter(lane);
    const laneActivity = Math.max(0.5, diff.laneActivity || 1.0);

    this.traffic.push({
      x,
      y,
      w: spec.w,
      h: spec.h,
      lane,
      targetLane: lane,
      straddling: straddleDivider !== null,
      variant: spec.variant,
      color,
      speed: Math.max(120, (laneBaseSpeed + speedOffset) * (diff.trafficSpeed || 1.0)),
      angle: 0,
      braking: false,
      blinker: 0,
      blinkerTimer: 0,
      laneChangeCooldown: straddleDivider !== null ? 99 : randRange(3.5, 7.0) / laneActivity,
      overtaken: false,
      nearMissed: false,
      collided: false,
    });
  }

  #trySpawnTrafficWave(diff = this.#getActiveDifficulty()) {
    // Check which lanes are blocked near the spawn edge (including divider-straddling cars)
    const blockedLanes = new Set();
    for (const car of this.traffic) {
      if (car.y < 145) {
        for (let l = 0; l < this.laneCount; l += 1) {
          if (Math.abs(car.x - this.#laneCenter(l)) < this.laneWidth * 0.85) {
            blockedLanes.add(l);
          }
        }
        blockedLanes.add(car.lane);
        blockedLanes.add(car.targetLane);
      }
    }

    const openLanes = [];
    for (let l = 0; l < this.laneCount; l += 1) {
      if (!blockedLanes.has(l)) openLanes.push(l);
    }

    // Always keep at least 1 lane completely open in the spawn band
    if (openLanes.length <= 1) return;

    // Rarely spawn a middle-line car only after the player lingers in the middle line
    const canCrossMiddle =
      this.middleCampTimer >= 2.0 && this.middleCrossCooldown <= 0;
    const middleOpen = openLanes.includes(1) && openLanes.includes(2) && openLanes.length >= 3;
    if (canCrossMiddle && middleOpen && Math.random() < 0.24) {
      this.middleCrossCooldown = randRange(4.8, 7.2);
      this.#spawnTrafficCar(-130, 1, { straddleDivider: 1, trafficSpeedScale: diff.trafficSpeed });
      return;
    }

    const chosenIdx = Math.floor(Math.random() * openLanes.length);
    const chosenLane = openLanes[chosenIdx];
    this.#spawnTrafficCar(-130, chosenLane, { trafficSpeedScale: diff.trafficSpeed });

    // Occasionally spawn a second car if at least 3 lanes were open (leaves >= 1 lane open!)
    const doubleChance = Math.min(0.75, 0.38 * (diff.trafficDensity || 1.0));
    if (openLanes.length >= 3 && Math.random() < doubleChance) {
      const remaining = openLanes.filter((l) => l !== chosenLane);
      const secondLane = remaining[Math.floor(Math.random() * remaining.length)];
      this.#spawnTrafficCar(-175 - randRange(20, 70), secondLane, {
        trafficSpeedScale: diff.trafficSpeed,
      });
    }
  }

  #trySpawnCoinLine() {
    const lane = Math.floor(Math.random() * this.laneCount);
    const count = Math.floor(randRange(3, 6));
    const startY = -60;

    // Avoid spawning coins directly inside a traffic car
    for (let i = 0; i < count; i += 1) {
      const cy = startY - i * 48;
      const cx = this.#laneCenter(lane);
      const overlapsCar = this.traffic.some(
        (car) =>
          Math.abs(car.x - cx) < car.w * 0.7 &&
          Math.abs(car.y - cy) < car.h * 0.7
      );
      if (!overlapsCar) {
        this.coins.push({
          x: cx,
          y: cy,
          r: 12,
          phase: i * 0.5,
        });
      }
    }
  }

  #updateTraffic(worldSpeed, dt) {
    let hitCar = null;
    const playerInMiddle = this.#isPlayerInMiddleLine();

    for (const car of this.traffic) {
      // Check headway behind any traffic car directly ahead in the same lane
      car.braking = false;
      let targetSpeed = car.speed;

      for (const other of this.traffic) {
        if (other === car) continue;
        if (Math.abs(other.x - car.x) < this.laneWidth * 0.72 && other.y < car.y) {
          const gap = car.y - car.h / 2 - (other.y + other.h / 2);
          if (gap > 0 && gap < 110) {
            targetSpeed = Math.min(targetSpeed, other.speed);
            car.braking = true;
          }
        }
      }

      const effectiveSpeed = car.braking ? targetSpeed : car.speed;

      // Rarely cross the middle line only if player lingers on it and cooldown is ready
      car.laneChangeCooldown -= dt;
      const shouldCrossMiddle =
        playerInMiddle &&
        this.middleCampTimer >= 1.8 &&
        this.middleCrossCooldown <= 0 &&
        !car.straddling &&
        car.blinker === 0 &&
        (car.lane === 1 || car.lane === 2) &&
        car.y > -40 &&
        car.y < this.player.y - 140;

      const shouldNormalShift =
        !car.straddling &&
        car.blinker === 0 &&
        car.laneChangeCooldown <= 0 &&
        car.y > 40 &&
        car.y < this.height * 0.5;

      if (shouldCrossMiddle || shouldNormalShift) {
        let dir;
        if (shouldCrossMiddle) {
          dir = car.lane === 1 ? 1 : -1; // Cross across the middle divider 1 <-> 2
        } else {
          dir = Math.random() < 0.5 ? -1 : 1;
        }
        const candidateLane = car.lane + dir;
        if (candidateLane >= 0 && candidateLane < this.laneCount) {
          const cx = this.#laneCenter(candidateLane);
          const safe = !this.traffic.some(
            (other) =>
              other !== car &&
              Math.abs(other.x - cx) < this.laneWidth * 0.85 &&
              Math.abs(other.y - car.y) < 135
          );
          if (safe) {
            car.blinker = dir;
            car.blinkerTimer = shouldCrossMiddle ? 0.45 : 0.65;
            car.targetLane = candidateLane;
            if (shouldCrossMiddle) {
              this.middleCrossCooldown = randRange(4.8, 7.2);
            }
          }
        }
        const laneActivity = Math.max(0.5, this.#getActiveDifficulty().laneActivity || 1.0);
        car.laneChangeCooldown = randRange(3.5, 7.0) / laneActivity;
      }

      if (car.blinker !== 0) {
        if (car.blinkerTimer > 0) {
          car.blinkerTimer -= dt;
        } else {
          const targetX = this.#laneCenter(car.targetLane);
          const dx = targetX - car.x;
          if (Math.abs(dx) < 2) {
            car.x = targetX;
            car.lane = car.targetLane;
            car.blinker = 0;
            car.angle = 0;
          } else {
            const slideSpeed = 140;
            const step = Math.sign(dx) * Math.min(Math.abs(dx), slideSpeed * dt);
            car.x += step;
            car.angle = Math.sign(dx) * 0.09;
          }
        }
      }

      // Relative vertical motion against player speed
      car.y += (worldSpeed - effectiveSpeed) * dt;

      // Overtake tracking
      if (!car.overtaken && car.y - car.h * 0.45 > this.player.y + this.player.h * 0.45) {
        car.overtaken = true;
        this.runStats.overtakes += 1;
        this.runStats.score += 20;
      }

      if (car.collided || this.player.invulnTimer > 0) {
        continue;
      }

      // Collision check (forgiving ~82% hitbox so near misses feel crisp and fair)
      const hitW = (this.player.w + car.w) * 0.41;
      const hitH = (this.player.h + car.h) * 0.43;
      const dx = Math.abs(this.player.x - car.x);
      const dy = Math.abs(this.player.y - car.y);

      if (dx < hitW && dy < hitH) {
        hitCar = car;
        break;
      }

      // Near-miss check: close horizontal shave while passing vertically
      if (!car.nearMissed && dy < (this.player.h + car.h) * 0.54) {
        const edgeGap = dx - (this.player.w + car.w) * 0.5;
        if (edgeGap >= -6 && edgeGap < 26 && worldSpeed - effectiveSpeed > 90) {
          car.nearMissed = true;
          this.runStats.nearMisses += 1;
          const bonus = this.player.boosting ? 75 : 50;
          this.runStats.score += bonus;
          this.player.boostEnergy = Math.min(100, this.player.boostEnergy + 18);

          this.soundEngine.playNearMiss();
          this.popups.push({
            x: (this.player.x + car.x) / 2,
            y: this.player.y - 26,
            text: `NEAR MISS +${bonus}`,
            color: '#38bdf8',
            life: 0.95,
            maxLife: 0.95,
          });
          this.#spawnSparks((this.player.x + car.x) / 2, this.player.y, '#38bdf8', 9);
        }
      }
    }

    this.traffic = this.traffic.filter((car) => car.y < this.height + 200 && car.y > -380);
    return hitCar;
  }

  #updateCoins(worldSpeed, dt) {
    const remaining = [];
    for (const coin of this.coins) {
      coin.y += worldSpeed * dt;
      const dx = coin.x - this.player.x;
      const dy = coin.y - this.player.y;
      const pickupRadius = coin.r + this.player.w * 0.62;

      if (dx * dx + dy * dy <= pickupRadius * pickupRadius) {
        // Pitch escalation combo chain
        if (this.globalTime - this.lastCoinAt <= 1.85) {
          this.coinComboStep += 1;
        } else {
          this.coinComboStep = 0;
        }
        this.lastCoinAt = this.globalTime;

        this.runStats.coins += 1;
        this.runStats.score += 25;
        this.soundEngine.playCoinPing(this.coinComboStep);

        this.#spawnSparks(coin.x, coin.y, '#facc15', 10);
        const comboLabel = this.coinComboStep >= 2 ? ` x${this.coinComboStep + 1}` : '';
        this.popups.push({
          x: coin.x,
          y: coin.y - 14,
          text: `+1 COIN${comboLabel}`,
          color: '#fde047',
          life: 0.75,
          maxLife: 0.75,
        });
        continue;
      }

      if (coin.y < this.height + 60) {
        remaining.push(coin);
      }
    }
    this.coins = remaining;
  }

  #triggerCrash() {
    this.mode = 'crashing';
    this.crashTimer = 0.65;
    this.player.boosting = false;
    this.soundEngine.playImpact();

    const settings = this.getProfile().settings;
    if (settings.screenShake) {
      this.shakeIntensity = 18;
    }

    this.#spawnSparks(this.player.x, this.player.y - 15, '#fb923c', 28);
    this.#spawnSparks(this.player.x, this.player.y - 15, '#f8fafc', 16);
    this.popups.push({
      x: this.player.x,
      y: this.player.y - 45,
      text: 'IMPACT!',
      color: '#ef4444',
      life: 0.8,
      maxLife: 0.8,
    });
    this.onHudUpdate({ ...this.runStats });
  }

  #spawnBoostBurst() {
    for (let i = 0; i < 14; i += 1) {
      this.particles.push({
        x: this.player.x + randRange(-12, 12),
        y: this.player.y + this.player.h * 0.48,
        vx: randRange(-65, 65),
        vy: randRange(160, 340),
        r: randRange(2.5, 5),
        color: i % 2 === 0 ? '#38bdf8' : '#fef08a',
        life: randRange(0.22, 0.45),
        maxLife: 0.45,
      });
    }
  }

  #spawnNitroParticle() {
    this.particles.push({
      x: this.player.x + (Math.random() < 0.5 ? -9 : 9) + randRange(-2, 2),
      y: this.player.y + this.player.h * 0.5 + 4,
      vx: randRange(-18, 18),
      vy: randRange(180, 290),
      r: randRange(2, 4.2),
      color: Math.random() < 0.65 ? '#38bdf8' : '#ffffff',
      life: 0.24,
      maxLife: 0.24,
    });
  }

  #spawnSparks(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = randRange(70, 260);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: randRange(2, 4.5),
        color,
        life: randRange(0.28, 0.55),
        maxLife: 0.55,
      });
    }
  }

  #updateParticles(dt) {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  #updatePopups(dt) {
    for (const pop of this.popups) {
      pop.y -= 48 * dt;
      pop.life -= dt;
    }
    this.popups = this.popups.filter((pop) => pop.life > 0);
  }

  render() {
    const ctx = this.ctx;
    const settings = this.getProfile().settings;
    ctx.save();

    if (settings.screenShake && this.shakeIntensity > 0.4) {
      const sx = Math.round((Math.random() - 0.5) * this.shakeIntensity);
      const sy = Math.round((Math.random() - 0.5) * this.shakeIntensity);
      ctx.translate(sx, sy);
    }

    // 1. Urban ground & sidewalks
    this.#renderEnvironment(ctx, settings.cityDetail !== 'low');

    // 2. Red & white curbs + 4-lane dark asphalt highway
    this.#renderHighway(ctx);

    // 3. Coins
    this.#renderCoins(ctx);

    // 4. Traffic & Player vehicles
    for (const car of this.traffic) {
      drawTrafficCar(ctx, car, this.globalTime);
    }

    if (this.mode !== 'menu') {
      const invuln = this.player.invulnTimer > 0;
      const blinkVisible = !invuln || Math.floor(this.player.invulnTimer * 14) % 2 === 0;
      if (invuln) {
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(
          this.player.x,
          this.player.y,
          this.player.w * 0.78,
          this.player.h * 0.62,
          0,
          0,
          Math.PI * 2
        );
        ctx.stroke();
        ctx.restore();
      }
      if (blinkVisible) {
        drawPlayerCar(ctx, {
          x: this.player.x,
          y: this.player.y,
          w: this.player.w,
          h: this.player.h,
          angle: this.player.angle,
          color: this.player.color,
          accentColor: this.player.spec.accentColor,
          number: this.player.spec.number,
          style: this.player.spec.style,
          boosting: this.player.boosting,
          braking: this.player.braking,
          time: this.globalTime,
        });
      }
    }

    // 5. Particles
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 6. Overhead highway gantries (above vehicles for depth!)
    this.#renderGantries(ctx);

    // 7. Speed lines when boosting
    if (this.mode === 'playing' && this.player.boosting) {
      this.#renderBoostSpeedLines(ctx);
    }

    // 8. Floating near-miss / coin popups
    this.#renderPopups(ctx);

    ctx.restore();
  }

  #renderEnvironment(ctx, highDetail) {
    // Crisp dusk/evening city ground
    ctx.fillStyle = '#111a2b';
    ctx.fillRect(0, 0, this.width, this.height);

    // Grass / urban shoulder strips alongside sidewalks
    const sidewalkW = 24;
    const leftSidewalkX = this.roadLeft - this.curbWidth - sidewalkW;
    const rightSidewalkX = this.roadRight + this.curbWidth;

    ctx.fillStyle = '#162b21';
    ctx.fillRect(Math.max(0, leftSidewalkX - 24), 0, 24, this.height);
    ctx.fillRect(rightSidewalkX + sidewalkW, 0, 24, this.height);

    // Concrete sidewalks
    ctx.fillStyle = '#2d3748';
    ctx.fillRect(leftSidewalkX, 0, sidewalkW, this.height);
    ctx.fillRect(rightSidewalkX, 0, sidewalkW, this.height);

    // Sidewalk seam lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.lineWidth = 1;
    const seamOffset = this.roadScroll % 48;
    for (let y = seamOffset - 48; y < this.height; y += 48) {
      ctx.beginPath();
      ctx.moveTo(leftSidewalkX, y);
      ctx.lineTo(leftSidewalkX + sidewalkW, y);
      ctx.moveTo(rightSidewalkX, y);
      ctx.lineTo(rightSidewalkX + sidewalkW, y);
      ctx.stroke();
    }

    // City buildings & foliage
    for (const item of this.scenery) {
      if (item.kind === 'tree') {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
        ctx.beginPath();
        ctx.arc(item.x + 4, item.y + 5, item.r, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = item.shade > 0.5 ? '#15803d' : '#166534';
        ctx.beginPath();
        ctx.arc(item.x, item.y, item.r, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#22c55e';
        ctx.beginPath();
        ctx.arc(item.x - item.r * 0.25, item.y - item.r * 0.25, item.r * 0.56, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Building drop shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        roundedRectPath(ctx, item.x + 8, item.y + 10, item.w, item.h, 4);
        ctx.fill();

        // Main building facade
        ctx.fillStyle = item.palette.wall;
        roundedRectPath(ctx, item.x, item.y, item.w, item.h, 4);
        ctx.fill();

        // Rooftop inset for 2.5D depth
        const inset = 7;
        ctx.fillStyle = item.palette.roof;
        roundedRectPath(
          ctx,
          item.x + inset,
          item.y + inset,
          item.w - inset * 2,
          item.h - inset * 2,
          3
        );
        ctx.fill();

        if (highDetail) {
          // Lit glowing windows along road-facing side
          ctx.fillStyle = item.palette.accent;
          const winX = item.side === 'left' ? item.x + item.w - 5 : item.x + 2;
          for (let wy = item.y + 10; wy < item.y + item.h - 10; wy += 14) {
            if (Math.sin(wy * 0.3 + item.windowSeed) > -0.35) {
              ctx.globalAlpha = 0.68;
              ctx.fillRect(winX, wy, 3, 7);
            }
          }
          ctx.globalAlpha = 1;

          // Rooftop AC units or helipad
          if (item.hasHelipad) {
            const cx = item.x + item.w * 0.5;
            const cy = item.y + item.h * 0.5;
            ctx.strokeStyle = 'rgba(226, 232, 240, 0.24)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(cx, cy, 16, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = 'rgba(226, 232, 240, 0.24)';
            ctx.font = '700 13px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('H', cx, cy + 0.5);
          } else {
            ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
            ctx.fillRect(item.x + 14, item.y + 14, 14, 10);
          }
        }
      }
    }

    // Street lamps along both sidewalks with warm ambient light pools
    const lampSpacing = 220;
    const lampStart = (this.roadScroll % lampSpacing) - lampSpacing;
    for (let y = lampStart; y < this.height + lampSpacing; y += lampSpacing) {
      const leftLampX = this.roadLeft - this.curbWidth - 10;
      const rightLampX = this.roadRight + this.curbWidth + 10;

      if (highDetail) {
        for (const lx of [leftLampX, rightLampX]) {
          const glow = ctx.createRadialGradient(lx, y, 2, lx, y, 52);
          glow.addColorStop(0, 'rgba(251, 191, 36, 0.22)');
          glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(lx, y, 52, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Lamp poles & heads
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(leftLampX - 2, y - 2, 12, 4);
      ctx.fillRect(rightLampX - 10, y - 2, 12, 4);

      ctx.fillStyle = '#fde68a';
      ctx.beginPath();
      ctx.arc(leftLampX + 8, y, 3.2, 0, Math.PI * 2);
      ctx.arc(rightLampX - 8, y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  #renderHighway(ctx) {
    // 1. Crisp high-contrast dark asphalt base
    const asphaltGrad = ctx.createLinearGradient(this.roadLeft, 0, this.roadRight, 0);
    asphaltGrad.addColorStop(0, '#1a202e');
    asphaltGrad.addColorStop(0.12, '#22293a');
    asphaltGrad.addColorStop(0.5, '#273044');
    asphaltGrad.addColorStop(0.88, '#22293a');
    asphaltGrad.addColorStop(1, '#1a202e');

    ctx.fillStyle = asphaltGrad;
    ctx.fillRect(this.roadLeft, 0, this.roadWidth, this.height);

    // Subtle tire wear bands per lane
    ctx.fillStyle = 'rgba(0, 0, 0, 0.12)';
    for (let l = 0; l < this.laneCount; l += 1) {
      const cx = this.#laneCenter(l);
      ctx.fillRect(Math.round(cx - 16), 0, 9, this.height);
      ctx.fillRect(Math.round(cx + 7), 0, 9, this.height);
    }

    // Asphalt grain speckles
    ctx.fillStyle = '#94a3b8';
    for (const s of this.speckles) {
      ctx.globalAlpha = s.alpha;
      ctx.fillRect(Math.round(this.roadLeft + s.x), Math.round(s.y), s.size, s.size);
    }
    ctx.globalAlpha = 1;

    // 2. Red and white curbs on left & right shoulders
    const blockH = 34;
    const curbCycle = blockH * 2;
    const curbOffset = this.roadScroll % curbCycle;

    for (let y = curbOffset - curbCycle; y < this.height + blockH; y += blockH) {
      const index = Math.round((y - curbOffset) / blockH);
      const isRed = Math.abs(index) % 2 === 0;
      const py = Math.round(y);
      ctx.fillStyle = isRed ? '#ef4444' : '#ffffff';

      ctx.fillRect(this.roadLeft - this.curbWidth, py, this.curbWidth, blockH + 1);
      ctx.fillRect(this.roadRight, py, this.curbWidth, blockH + 1);
    }

    // Subtle curb bevel shadows
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.fillRect(this.roadLeft - 3, 0, 3, this.height);
    ctx.fillRect(this.roadRight, 0, 3, this.height);

    // 3. Crisp solid shoulder edge stripes inside the curbs
    ctx.fillStyle = 'rgba(248, 250, 252, 0.9)';
    ctx.fillRect(this.roadLeft + 3, 0, 3, this.height);
    ctx.fillRect(this.roadRight - 6, 0, 3, this.height);

    // 4. Crisp dashed lane dividers between the 4 lanes
    const dashLen = 40;
    const gapLen = 44;
    const dashCycle = dashLen + gapLen;
    const dashOffset = this.roadScroll % dashCycle;

    ctx.fillStyle = 'rgba(248, 250, 252, 0.84)';
    for (let l = 1; l < this.laneCount; l += 1) {
      const dividerX = Math.round(this.roadLeft + l * this.laneWidth - 2);
      for (let y = dashOffset - dashCycle; y < this.height; y += dashCycle) {
        ctx.fillRect(dividerX, Math.round(y), 4, dashLen);
      }
    }
  }

  #renderCoins(ctx) {
    for (const coin of this.coins) {
      const spinScale = 0.45 + 0.55 * Math.abs(Math.cos(this.globalTime * 5.2 + coin.phase));

      ctx.save();
      ctx.translate(coin.x, coin.y);

      // Soft golden halo
      ctx.fillStyle = 'rgba(250, 204, 21, 0.18)';
      ctx.beginPath();
      ctx.arc(0, 0, coin.r + 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.scale(spinScale, 1);

      // Outer coin rim
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(0, 0, coin.r, 0, Math.PI * 2);
      ctx.fill();

      // Inner bright gold face
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(0, 0, coin.r * 0.74, 0, Math.PI * 2);
      ctx.fill();

      // Center emblem stripe
      ctx.fillStyle = '#b45309';
      ctx.fillRect(-1.5, -5, 3, 10);

      ctx.restore();
    }
  }

  #renderGantries(ctx) {
    for (const g of this.gantries) {
      // Asphalt shadow cast below gantry
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.fillRect(this.roadLeft - 12, g.y + 32, this.roadWidth + 24, 14);

      // Steel truss beam
      ctx.fillStyle = '#475569';
      ctx.fillRect(this.roadLeft - 24, g.y, this.roadWidth + 48, 9);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(this.roadLeft - 24, g.y + 2, this.roadWidth + 48, 3);

      // Overhead green highway signboard
      const signW = Math.min(220, this.roadWidth * 0.62);
      const signX = (this.width - signW) / 2;
      ctx.fillStyle = '#065f46';
      roundedRectPath(ctx, signX, g.y - 11, signW, 28, 4);
      ctx.fill();
      ctx.strokeStyle = '#d1fae5';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = '#ecfdf5';
      ctx.font = '700 11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(g.label, this.width / 2, g.y + 3);
    }
  }

  #renderBoostSpeedLines(ctx) {
    if (this.roadLeft < 40) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      const x =
        side < 0
          ? randRange(12, Math.max(20, this.roadLeft - 28))
          : randRange(Math.min(this.width - 20, this.roadRight + 28), this.width - 12);
      const y = randRange(0, this.height);
      const len = randRange(45, 95);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + len);
      ctx.stroke();
    }
    ctx.restore();
  }

  #renderPopups(ctx) {
    for (const pop of this.popups) {
      const alpha = Math.min(1, pop.life / pop.maxLife);
      const px = Math.round(pop.x);
      const py = Math.round(pop.y);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '800 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(7, 11, 22, 0.9)';
      ctx.strokeText(pop.text, px, py);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, px, py);
      ctx.restore();
    }
  }
}
