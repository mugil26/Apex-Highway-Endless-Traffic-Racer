import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { createAppServer, listenWithFallback, ProfileStore } from '../server.js';

async function startTempServer() {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'traffic-racer-test-'));
  const dataFilePath = path.join(tempDir, 'db.json');
  const { server, store } = createAppServer({ dataFilePath });
  await store.init();

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  return {
    baseUrl,
    dataFilePath,
    async cleanup() {
      await new Promise((resolve) => server.close(resolve));
      await fs.rm(tempDir, { recursive: true, force: true });
    },
  };
}

test('Static frontend routes serve HTML, CSS, and JS modules', async () => {
  const ctx = await startTempServer();
  try {
    const htmlRes = await fetch(`${ctx.baseUrl}/`);
    assert.equal(htmlRes.status, 200);
    assert.match(htmlRes.headers.get('content-type'), /text\/html/);
    const html = await htmlRes.text();
    assert.match(html, /APEX HIGHWAY/);

    const cssRes = await fetch(`${ctx.baseUrl}/styles.css`);
    assert.equal(cssRes.status, 200);
    assert.match(cssRes.headers.get('content-type'), /text\/css/);

    const jsRes = await fetch(`${ctx.baseUrl}/js/main.js`);
    assert.equal(jsRes.status, 200);
    assert.match(jsRes.headers.get('content-type'), /javascript/);
  } finally {
    await ctx.cleanup();
  }
});

test('Profile, idempotent telemetry runs, garage unlock/equip, settings, and reset', async () => {
  const ctx = await startTempServer();
  try {
    // 1. Health & initial profile
    const health = await fetch(`${ctx.baseUrl}/api/health`).then((r) => r.json());
    assert.equal(health.ok, true);

    const initProf = await fetch(`${ctx.baseUrl}/api/profile`).then((r) => r.json());
    assert.equal(initProf.profile.coins, 0);
    assert.equal(initProf.profile.bestScore, 0);
    assert.deepEqual(initProf.profile.unlockedCars, ['apex-gt']);

    // 2. Record run telemetry
    const runPayload = {
      runId: 'run-idempotent-1',
      score: 1450,
      coinsEarned: 150,
      distance: 1240.5,
      overtakes: 18,
      nearMisses: 5,
      timeDriven: 62.4,
      carId: 'apex-gt',
    };

    const run1 = await fetch(`${ctx.baseUrl}/api/telemetry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(runPayload),
    }).then((r) => r.json());

    assert.equal(run1.ok, true);
    assert.equal(run1.duplicate, false);
    assert.equal(run1.isNewBest, true);
    assert.equal(run1.profile.coins, 150);
    assert.equal(run1.profile.bestScore, 1450);
    assert.equal(run1.profile.totalRuns, 1);
    assert.equal(run1.profile.telemetry.distance, 1240.5);
    assert.equal(run1.profile.telemetry.overtakes, 18);
    assert.equal(run1.profile.telemetry.nearMisses, 5);
    assert.equal(run1.profile.telemetry.timeDriven, 62.4);

    // 3. Re-submitting same runId must be idempotent (no double-counting)
    const dupRun = await fetch(`${ctx.baseUrl}/api/telemetry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(runPayload),
    }).then((r) => r.json());

    assert.equal(dupRun.ok, true);
    assert.equal(dupRun.duplicate, true);
    assert.equal(dupRun.profile.coins, 150);
    assert.equal(dupRun.profile.totalRuns, 1);

    // 4. Reject unlocking expensive car with insufficient coins (crimson-viper costs 280)
    const badUnlock = await fetch(`${ctx.baseUrl}/api/garage/unlock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ carId: 'crimson-viper' }),
    });
    assert.equal(badUnlock.status, 400);

    // 5. Unlock volt-s4 (cost 120, leaving 30 coins) & equip color
    const unlockRes = await fetch(`${ctx.baseUrl}/api/garage/unlock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ carId: 'volt-s4', equip: true }),
    }).then((r) => r.json());

    assert.equal(unlockRes.ok, true);
    assert.equal(unlockRes.profile.coins, 30);
    assert.equal(unlockRes.profile.selectedCar, 'volt-s4');
    assert.ok(unlockRes.profile.unlockedCars.includes('volt-s4'));

    const equipRes = await fetch(`${ctx.baseUrl}/api/garage/equip`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ carId: 'apex-gt', color: '#ef4444' }),
    }).then((r) => r.json());

    assert.equal(equipRes.profile.selectedCar, 'apex-gt');
    assert.equal(equipRes.profile.selectedColor, '#ef4444');

    const factoryEquip = await fetch(`${ctx.baseUrl}/api/garage/equip`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ color: 'factory' }),
    }).then((r) => r.json());
    assert.equal(factoryEquip.profile.selectedColor, 'factory');

    // 6. Update settings & controller tuning with clamping, sound toggles, and custom keybinds
    const settingsRes = await fetch(`${ctx.baseUrl}/api/settings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        soundEnabled: false,
        boostSfx: false,
        coinSfx: true,
        impactSfx: false,
        steerSensitivity: 5.0, // Should clamp to 2.0
        speedScale: 1.35,
        throttleResponse: 0.2, // Should clamp to 0.5
        brakePower: 1.8,
        boostPower: 1.45,
        onScreenController: 'always',
        mobileControlStyle: 'drag',
        mobileLayout: 'left-handed',
        mobileButtonSize: 'large',
        keybinds: {
          steerLeft: 'KeyJ',
          steerRight: 'KeyL',
          throttle: 'KeyI',
          brake: 'KeyK',
          boost: 'KeyB',
        },
        difficultyMode: 'hard',
        difficultyConfigs: {
          hard: {
            lives: 9, // Should clamp to 5
            trafficDensity: 5.0, // Should clamp to 1.8
            trafficSpeed: 1.4,
            rampRate: 1.75,
            laneActivity: 1.6,
          },
        },
        cityDetail: 'low',
      }),
    }).then((r) => r.json());

    assert.equal(settingsRes.profile.settings.soundEnabled, false);
    assert.equal(settingsRes.profile.settings.boostSfx, false);
    assert.equal(settingsRes.profile.settings.coinSfx, true);
    assert.equal(settingsRes.profile.settings.impactSfx, false);
    assert.equal(settingsRes.profile.settings.steerSensitivity, 2.0);
    assert.equal(settingsRes.profile.settings.speedScale, 1.35);
    assert.equal(settingsRes.profile.settings.throttleResponse, 0.5);
    assert.equal(settingsRes.profile.settings.brakePower, 1.8);
    assert.equal(settingsRes.profile.settings.boostPower, 1.45);
    assert.equal(settingsRes.profile.settings.onScreenController, 'always');
    assert.equal(settingsRes.profile.settings.mobileControlStyle, 'drag');
    assert.equal(settingsRes.profile.settings.mobileLayout, 'left-handed');
    assert.equal(settingsRes.profile.settings.mobileButtonSize, 'large');
    assert.equal(settingsRes.profile.settings.keybinds.boost, 'KeyB');
    assert.equal(settingsRes.profile.settings.keybinds.steerLeft, 'KeyJ');
    assert.equal(settingsRes.profile.settings.difficultyMode, 'hard');
    assert.equal(settingsRes.profile.settings.difficultyConfigs.hard.lives, 5);
    assert.equal(settingsRes.profile.settings.difficultyConfigs.hard.trafficDensity, 1.8);
    assert.equal(settingsRes.profile.settings.difficultyConfigs.hard.trafficSpeed, 1.4);
    assert.equal(settingsRes.profile.settings.difficultyConfigs.easy.lives, 3);
    assert.equal(settingsRes.profile.settings.cityDetail, 'low');

    // 7. Persistence check via fresh ProfileStore reading same file
    const reloadedStore = new ProfileStore(ctx.dataFilePath);
    const reloaded = await reloadedStore.getProfile();
    assert.equal(reloaded.coins, 30);
    assert.equal(reloaded.telemetry.overtakes, 18);
    assert.equal(reloaded.settings.soundEnabled, false);
    assert.equal(reloaded.settings.speedScale, 1.35);
    assert.equal(reloaded.settings.mobileControlStyle, 'drag');
    assert.equal(reloaded.settings.mobileLayout, 'left-handed');
    assert.equal(reloaded.settings.mobileButtonSize, 'large');
    assert.equal(reloaded.settings.keybinds.throttle, 'KeyI');
    assert.equal(reloaded.settings.difficultyMode, 'hard');
    assert.equal(reloaded.settings.difficultyConfigs.hard.rampRate, 1.75);

    // 8. Reset profile while preserving settings
    const resetKeep = await fetch(`${ctx.baseUrl}/api/profile/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ preserveSettings: true }),
    }).then((r) => r.json());

    assert.equal(resetKeep.profile.coins, 0);
    assert.equal(resetKeep.profile.bestScore, 0);
    assert.equal(resetKeep.profile.totalRuns, 0);
    assert.deepEqual(resetKeep.profile.unlockedCars, ['apex-gt']);
    assert.equal(resetKeep.profile.telemetry.distance, 0);
    assert.equal(resetKeep.profile.settings.soundEnabled, false);

    // 9. Full factory reset
    const resetAll = await fetch(`${ctx.baseUrl}/api/profile/reset`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ preserveSettings: false }),
    }).then((r) => r.json());

    assert.equal(resetAll.profile.settings.soundEnabled, true);
    assert.equal(resetAll.profile.settings.steerSensitivity, 1.0);
  } finally {
    await ctx.cleanup();
  }
});

test('listenWithFallback advances past a busy port when fallback is enabled', async () => {
  const blocker = net.createServer();
  await new Promise((resolve) => blocker.listen(0, resolve));
  const busyPort = blocker.address().port;

  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'traffic-racer-port-'));
  const { server, store } = createAppServer({ dataFilePath: path.join(tempDir, 'db.json') });
  await store.init();

  try {
    const boundPort = await listenWithFallback(server, busyPort, true);
    assert.ok(boundPort > busyPort);
    const res = await fetch(`http://localhost:${boundPort}/api/health`);
    assert.equal(res.status, 200);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await new Promise((resolve) => blocker.close(resolve));
    await fs.rm(tempDir, { recursive: true, force: true });
  }
});
