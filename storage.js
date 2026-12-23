import {
  CAR_CATALOG,
  DIFFICULTY_MODES,
  createDefaultDifficultyConfigs,
  createDefaultProfile,
  createDefaultSettings,
} from './cars-data.js';

function mergeDifficultyConfigs(baseConfigs, patchConfigs) {
  const defaults = createDefaultDifficultyConfigs();
  const merged = {};
  for (const mode of DIFFICULTY_MODES) {
    merged[mode] = {
      ...defaults[mode],
      ...(baseConfigs?.[mode] || {}),
      ...(patchConfigs?.[mode] || {}),
    };
  }
  return merged;
}

const PROFILE_STORAGE_KEY = 'apex_highway_profile_v1';
const QUEUE_STORAGE_KEY = 'apex_highway_sync_queue_v1';
const CAR_MAP = new Map(CAR_CATALOG.map((car) => [car.id, car]));

function generateUuid() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `run-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 3500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
    });
    const text = await res.text();
    let json = null;
    try {
      json = text ? JSON.parse(text) : {};
    } catch {
      json = null;
    }
    return { ok: res.ok, status: res.status, data: json };
  } finally {
    clearTimeout(timer);
  }
}

function normalizeLocalProfile(raw) {
  const defaults = createDefaultProfile();
  if (!raw || typeof raw !== 'object') return defaults;
  return {
    ...defaults,
    ...raw,
    telemetry: {
      ...defaults.telemetry,
      ...(raw.telemetry || {}),
    },
    settings: {
      ...createDefaultSettings(),
      ...(raw.settings || {}),
      keybinds: {
        ...createDefaultSettings().keybinds,
        ...(raw.settings?.keybinds || {}),
      },
      difficultyConfigs: mergeDifficultyConfigs(
        createDefaultDifficultyConfigs(),
        raw.settings?.difficultyConfigs
      ),
    },
    unlockedCars: Array.isArray(raw.unlockedCars) && raw.unlockedCars.length
      ? Array.from(new Set(['apex-gt', ...raw.unlockedCars]))
      : defaults.unlockedCars,
    recentRuns: Array.isArray(raw.recentRuns) ? raw.recentRuns.slice(0, 20) : [],
  };
}

/**
 * Offline-first profile and telemetry manager.
 * Reads and mutates localStorage instantaneously, queues server writes, and
 * automatically syncs with the Node.js backend whenever connectivity returns.
 */
export class SyncManager {
  constructor() {
    this.profile = this.#loadProfileFromStorage();
    this.queue = this.#loadQueueFromStorage();
    this.status = navigator.onLine ? 'syncing' : 'offline';
    this.syncPromise = null;
    this.resyncRequested = false;
    this.listeners = new Set();
    this.syncTimer = null;
  }

  #loadProfileFromStorage() {
    try {
      const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
      return raw ? normalizeLocalProfile(JSON.parse(raw)) : createDefaultProfile();
    } catch {
      return createDefaultProfile();
    }
  }

  #saveProfileToStorage() {
    try {
      localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(this.profile));
    } catch (err) {
      console.warn('[SyncManager] Could not write profile to localStorage:', err);
    }
  }

  #loadQueueFromStorage() {
    try {
      const raw = localStorage.getItem(QUEUE_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  #saveQueueToStorage() {
    try {
      localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(this.queue));
    } catch (err) {
      console.warn('[SyncManager] Could not write sync queue to localStorage:', err);
    }
  }

  subscribe(listener) {
    this.listeners.add(listener);
    listener({
      profile: this.profile,
      status: this.status,
      pendingCount: this.queue.length,
    });
    return () => this.listeners.delete(listener);
  }

  #emit() {
    const snapshot = {
      profile: this.profile,
      status: this.status,
      pendingCount: this.queue.length,
    };
    for (const listener of this.listeners) {
      listener(snapshot);
    }
  }

  getProfile() {
    return this.profile;
  }

  getSettings() {
    return this.profile.settings;
  }

  async init() {
    window.addEventListener('online', () => {
      this.syncNow();
    });

    window.addEventListener('offline', () => {
      this.status = 'offline';
      this.#emit();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        this.syncNow();
      }
    });

    this.syncTimer = setInterval(() => {
      if (this.queue.length > 0 || this.status === 'offline') {
        this.syncNow();
      }
    }, 4500);

    await this.syncNow();
  }

  destroy() {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
      this.syncTimer = null;
    }
  }

  async syncNow() {
    if (this.syncPromise) {
      this.resyncRequested = true;
      return this.syncPromise;
    }

    this.syncPromise = this.#runSyncLoop().finally(() => {
      this.syncPromise = null;
    });
    return this.syncPromise;
  }

  async #runSyncLoop() {
    let lastResult = false;
    do {
      this.resyncRequested = false;
      lastResult = await this.#performSyncPass();
    } while (this.resyncRequested);
    return lastResult;
  }

  async #performSyncPass() {
    if (this.queue.length > 0 || this.status !== 'synced') {
      this.status = 'syncing';
      this.#emit();
    }

    try {
      // 1. Drain any pending offline operations sequentially in FIFO order
      let lastServerProfile = null;
      while (this.queue.length > 0) {
        const op = this.queue[0];
        const res = await fetchJsonWithTimeout(op.endpoint, {
          method: op.method,
          body: JSON.stringify(op.body),
        });

        if (res.status >= 500) {
          throw new Error(`Server error ${res.status}`);
        }

        if (!res.ok && res.status >= 400 && res.status < 500) {
          // Drop permanently invalid queued operation so queue does not deadlock
          console.warn('[SyncManager] Dropping rejected queued op:', op.type, res.data?.error);
          this.queue.shift();
          this.#saveQueueToStorage();
          continue;
        }

        this.queue.shift();
        this.#saveQueueToStorage();
        if (res.data?.profile) {
          lastServerProfile = res.data.profile;
        }
      }

      // 2. Fetch canonical server state once queue is empty
      if (lastServerProfile && !this.resyncRequested) {
        this.profile = normalizeLocalProfile(lastServerProfile);
        this.#saveProfileToStorage();
      } else if (!this.resyncRequested) {
        const res = await fetchJsonWithTimeout('/api/profile', { method: 'GET' });
        if (!res.ok || !res.data?.profile) {
          throw new Error('Failed to fetch server profile');
        }
        // Only apply server profile if no new local ops arrived while fetching
        if (this.queue.length === 0 && !this.resyncRequested) {
          this.profile = normalizeLocalProfile(res.data.profile);
          this.#saveProfileToStorage();
        }
      }

      this.status = 'synced';
      this.#emit();
      return true;
    } catch {
      this.status = 'offline';
      this.#emit();
      return false;
    }
  }

  #enqueue(op) {
    if (
      op.type === 'UPDATE_SETTINGS' &&
      this.queue.length > 0 &&
      this.queue[this.queue.length - 1].type === 'UPDATE_SETTINGS'
    ) {
      // Coalesce consecutive settings changes into one latest payload
      const prev = this.queue[this.queue.length - 1];
      prev.body = {
        ...prev.body,
        ...op.body,
        keybinds: {
          ...(prev.body?.keybinds || {}),
          ...(op.body?.keybinds || {}),
        },
        difficultyConfigs: mergeDifficultyConfigs(
          prev.body?.difficultyConfigs,
          op.body?.difficultyConfigs
        ),
      };
    } else {
      this.queue.push(op);
    }
    this.#saveQueueToStorage();
    this.#emit();
    // Kick off async background sync without blocking the caller
    this.syncNow();
  }

  recordRun(runData) {
    const runId = generateUuid();
    const score = Math.max(0, Math.floor(runData.score || 0));
    const coinsEarned = Math.max(0, Math.floor(runData.coinsEarned || 0));
    const distance = Math.max(0, Math.round((runData.distance || 0) * 10) / 10);
    const overtakes = Math.max(0, Math.floor(runData.overtakes || 0));
    const nearMisses = Math.max(0, Math.floor(runData.nearMisses || 0));
    const timeDriven = Math.max(0, Math.round((runData.timeDriven || 0) * 10) / 10);
    const timestamp = new Date().toISOString();

    const isNewBest = score > this.profile.bestScore;

    this.profile.coins += coinsEarned;
    this.profile.bestScore = Math.max(this.profile.bestScore, score);
    this.profile.bestDistance = Math.max(this.profile.bestDistance, distance);
    this.profile.totalRuns += 1;
    this.profile.telemetry.distance =
      Math.round((this.profile.telemetry.distance + distance) * 10) / 10;
    this.profile.telemetry.overtakes += overtakes;
    this.profile.telemetry.nearMisses += nearMisses;
    this.profile.telemetry.timeDriven =
      Math.round((this.profile.telemetry.timeDriven + timeDriven) * 10) / 10;
    this.profile.recentRuns.unshift({
      runId,
      score,
      coinsEarned,
      distance,
      overtakes,
      nearMisses,
      timeDriven,
      carId: this.profile.selectedCar,
      timestamp,
    });
    this.profile.recentRuns = this.profile.recentRuns.slice(0, 20);
    this.profile.updatedAt = timestamp;
    this.#saveProfileToStorage();

    this.#enqueue({
      type: 'RUN_TELEMETRY',
      endpoint: '/api/telemetry',
      method: 'POST',
      body: {
        runId,
        score,
        coinsEarned,
        distance,
        overtakes,
        nearMisses,
        timeDriven,
        carId: this.profile.selectedCar,
        timestamp,
      },
    });

    return { isNewBest, profile: this.profile };
  }

  updateSettings(partialSettings) {
    const nextKeybinds = partialSettings.keybinds
      ? {
          ...(this.profile.settings.keybinds || {}),
          ...partialSettings.keybinds,
        }
      : this.profile.settings.keybinds;

    const nextDifficultyConfigs = partialSettings.difficultyConfigs
      ? mergeDifficultyConfigs(
          this.profile.settings.difficultyConfigs,
          partialSettings.difficultyConfigs
        )
      : this.profile.settings.difficultyConfigs;

    this.profile.settings = {
      ...this.profile.settings,
      ...partialSettings,
      keybinds: nextKeybinds,
      difficultyConfigs: nextDifficultyConfigs,
    };
    this.profile.updatedAt = new Date().toISOString();
    this.#saveProfileToStorage();

    this.#enqueue({
      type: 'UPDATE_SETTINGS',
      endpoint: '/api/settings',
      method: 'PUT',
      body: { ...this.profile.settings },
    });

    return this.profile.settings;
  }

  unlockCar(carId) {
    const car = CAR_MAP.get(carId);
    if (!car) {
      return { ok: false, error: 'Unknown vehicle.' };
    }
    if (this.profile.unlockedCars.includes(carId)) {
      return this.equipCar(carId);
    }
    if (this.profile.coins < car.cost) {
      return { ok: false, error: `Need ${car.cost - this.profile.coins} more coins.` };
    }

    this.profile.coins -= car.cost;
    this.profile.unlockedCars.push(carId);
    this.profile.selectedCar = carId;
    this.profile.updatedAt = new Date().toISOString();
    this.#saveProfileToStorage();

    this.#enqueue({
      type: 'GARAGE_UNLOCK',
      endpoint: '/api/garage/unlock',
      method: 'POST',
      body: { carId, equip: true },
    });

    return { ok: true, profile: this.profile };
  }

  equipCar(carId, color) {
    const payload = {};
    if (carId !== undefined) {
      if (!this.profile.unlockedCars.includes(carId)) {
        return { ok: false, error: 'Vehicle is locked.' };
      }
      this.profile.selectedCar = carId;
      payload.carId = carId;
    }
    if (color !== undefined) {
      this.profile.selectedColor = color;
      payload.color = color;
    }
    this.profile.updatedAt = new Date().toISOString();
    this.#saveProfileToStorage();

    this.#enqueue({
      type: 'GARAGE_EQUIP',
      endpoint: '/api/garage/equip',
      method: 'PUT',
      body: payload,
    });

    return { ok: true, profile: this.profile };
  }

  resetProfile({ preserveSettings = true } = {}) {
    const savedSettings = preserveSettings
      ? { ...this.profile.settings }
      : createDefaultSettings();
    const fresh = createDefaultProfile();
    fresh.settings = savedSettings;
    this.profile = fresh;
    this.#saveProfileToStorage();

    // Supersede older pre-reset mutations while queueing the reset
    this.queue = [
      {
        type: 'RESET_PROFILE',
        endpoint: '/api/profile/reset',
        method: 'POST',
        body: { preserveSettings },
      },
    ];
    this.#saveQueueToStorage();
    this.#emit();
    this.syncNow();

    return this.profile;
  }
}
