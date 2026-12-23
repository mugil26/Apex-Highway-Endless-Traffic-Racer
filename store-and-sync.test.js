import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { ProfileStore } from '../server.js';
import { CAR_CATALOG, resolveCarPaint } from '../public/js/cars-data.js';
import { drawPlayerCar, drawTrafficCar } from '../public/js/cars.js';

function installBrowserMocks() {
  const store = new Map();
  const listeners = { window: new Map(), document: new Map() };

  globalThis.localStorage = {
    getItem(k) {
      return store.has(k) ? store.get(k) : null;
    },
    setItem(k, v) {
      store.set(k, String(v));
    },
    removeItem(k) {
      store.delete(k);
    },
  };

  globalThis.window = {
    addEventListener(type, fn) {
      listeners.window.set(type, fn);
    },
  };

  globalThis.document = {
    visibilityState: 'visible',
    addEventListener(type, fn) {
      listeners.document.set(type, fn);
    },
  };

  if (!globalThis.navigator) {
    Object.defineProperty(globalThis, 'navigator', {
      value: { onLine: true },
      configurable: true,
    });
  }

  return { store, listeners };
}

test('ProfileStore persists atomically and prevents duplicate runId credits', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'store-unit-'));
  const file = path.join(dir, 'db.json');
  try {
    const store = new ProfileStore(file);
    await store.init();

    const first = await store.recordRun({
      runId: 'abc-1',
      score: 900,
      coinsEarned: 130,
      distance: 500,
      overtakes: 9,
      nearMisses: 2,
      timeDriven: 30,
    });
    assert.equal(first.duplicate, false);
    assert.equal(first.profile.coins, 130);

    const dup = await store.recordRun({
      runId: 'abc-1',
      score: 900,
      coinsEarned: 130,
      distance: 500,
      overtakes: 9,
      nearMisses: 2,
      timeDriven: 30,
    });
    assert.equal(dup.duplicate, true);
    assert.equal(dup.profile.coins, 130);

    const unlock = await store.unlockCar({ carId: 'volt-s4', equip: true });
    assert.equal(unlock.profile.coins, 10);
    assert.equal(unlock.profile.selectedCar, 'volt-s4');

    await assert.rejects(() => store.unlockCar({ carId: 'crimson-viper' }), /Insufficient coins/);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('SyncManager stays responsive offline, queues runs/settings/unlocks, and auto-syncs on reconnect', async () => {
  installBrowserMocks();
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'sync-unit-'));
  const file = path.join(dir, 'db.json');
  const backendStore = new ProfileStore(file);
  await backendStore.init();

  let serverOnline = false;
  const originalFetch = globalThis.fetch;

  globalThis.fetch = async (url, options = {}) => {
    if (!serverOnline) {
      throw new TypeError('Failed to fetch: connection refused');
    }
    const body = options.body ? JSON.parse(options.body) : {};
    if (url === '/api/profile' && options.method === 'GET') {
      const profile = await backendStore.getProfile();
      return new Response(JSON.stringify({ ok: true, profile }), { status: 200 });
    }
    if (url === '/api/telemetry' && options.method === 'POST') {
      const result = await backendStore.recordRun(body);
      return new Response(JSON.stringify({ ok: true, ...result }), { status: 200 });
    }
    if (url === '/api/settings' && options.method === 'PUT') {
      const profile = await backendStore.updateSettings(body);
      return new Response(JSON.stringify({ ok: true, profile }), { status: 200 });
    }
    if (url === '/api/garage/unlock' && options.method === 'POST') {
      const result = await backendStore.unlockCar(body);
      return new Response(JSON.stringify({ ok: true, ...result }), { status: 200 });
    }
    if (url === '/api/profile/reset' && options.method === 'POST') {
      const profile = await backendStore.resetProfile(body);
      return new Response(JSON.stringify({ ok: true, profile }), { status: 200 });
    }
    return new Response(JSON.stringify({ ok: false }), { status: 404 });
  };

  let sync = null;
  try {
    const { SyncManager } = await import('../public/js/storage.js');
    sync = new SyncManager();
    await sync.init();
    assert.equal(sync.status, 'offline');

    // Offline actions succeed immediately locally and queue up
    sync.recordRun({
      score: 1200,
      coinsEarned: 150,
      distance: 900,
      overtakes: 12,
      nearMisses: 4,
      timeDriven: 45,
    });
    sync.updateSettings({
      soundEnabled: false,
      speedScale: 1.25,
      mobileControlStyle: 'drag',
      mobileLayout: 'left-handed',
      difficultyMode: 'custom',
      difficultyConfigs: { custom: { lives: 4 } },
    });
    sync.updateSettings({
      coinSfx: false,
      mobileButtonSize: 'large',
      keybinds: { boost: 'KeyB' },
      difficultyConfigs: { custom: { trafficDensity: 1.5 } },
    }); // should coalesce with previous UPDATE_SETTINGS without dropping custom.lives
    const unlockResult = sync.unlockCar('volt-s4');
    assert.equal(unlockResult.ok, true);

    assert.equal(sync.getProfile().coins, 30);
    assert.equal(sync.getProfile().selectedCar, 'volt-s4');
    assert.equal(sync.queue.length, 3); // RUN_TELEMETRY, coalesced UPDATE_SETTINGS, GARAGE_UNLOCK

    // Bring backend back online and sync
    serverOnline = true;
    const synced = await sync.syncNow();
    assert.equal(synced, true);
    assert.equal(sync.status, 'synced');
    assert.equal(sync.queue.length, 0);

    const serverProfile = await backendStore.getProfile();
    assert.equal(serverProfile.coins, 30);
    assert.equal(serverProfile.bestScore, 1200);
    assert.equal(serverProfile.selectedCar, 'volt-s4');
    assert.equal(serverProfile.settings.soundEnabled, false);
    assert.equal(serverProfile.settings.coinSfx, false);
    assert.equal(serverProfile.settings.speedScale, 1.25);
    assert.equal(serverProfile.settings.mobileControlStyle, 'drag');
    assert.equal(serverProfile.settings.mobileLayout, 'left-handed');
    assert.equal(serverProfile.settings.mobileButtonSize, 'large');
    assert.equal(serverProfile.settings.keybinds.boost, 'KeyB');
    assert.equal(serverProfile.settings.keybinds.steerLeft, 'ArrowLeft');
    assert.equal(serverProfile.settings.difficultyMode, 'custom');
    assert.equal(serverProfile.settings.difficultyConfigs.custom.lives, 4);
    assert.equal(serverProfile.settings.difficultyConfigs.custom.trafficDensity, 1.5);
    assert.equal(serverProfile.telemetry.nearMisses, 4);

  } finally {
    if (sync?.syncTimer) clearInterval(sync.syncTimer);
    globalThis.fetch = originalFetch;
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('drawPlayerCar and drawTrafficCar render all car styles without runtime errors', () => {
  const createMockCtx = () => {
    const grad = { addColorStop() {} };
    let ops = 0;
    return {
      get ops() { return ops; },
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      font: '',
      textAlign: '',
      textBaseline: '',
      save() { ops += 1; },
      restore() { ops += 1; },
      translate() {},
      rotate() {},
      beginPath() {},
      closePath() {},
      moveTo() {},
      lineTo() {},
      quadraticCurveTo() {},
      bezierCurveTo() {},
      arc() {},
      ellipse() {},
      rect() {},
      fill() { ops += 1; },
      stroke() { ops += 1; },
      fillRect() { ops += 1; },
      strokeRect() { ops += 1; },
      fillText() { ops += 1; },
      createLinearGradient() { return grad; },
    };
  };

  for (const car of CAR_CATALOG) {
    const ctx = createMockCtx();
    drawPlayerCar(ctx, {
      x: 110,
      y: 68,
      w: 50,
      h: 100,
      angle: -0.45,
      color: resolveCarPaint(car, 'factory'),
      accentColor: car.accentColor,
      number: car.number,
      style: car.style,
      boosting: true,
      braking: true,
      headlights: true,
      time: 1.2,
    });
    assert.ok(ctx.ops > 10, `Expected drawing operations for ${car.id}`);
  }

  for (const variant of ['sedan', 'sport', 'taxi', 'suv', 'van', 'truck']) {
    const ctx = createMockCtx();
    drawTrafficCar(ctx, {
      x: 100,
      y: 100,
      w: 44,
      h: 84,
      angle: 0,
      color: '#38bdf8',
      variant,
      braking: true,
      blinker: 1,
    }, 1.2);
    assert.ok(ctx.ops > 8, `Expected drawing operations for traffic ${variant}`);
  }
});
