import http from 'node:http';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  CAR_CATALOG,
  COLOR_SWATCHES,
  DIFFICULTY_MODES,
  createDefaultDifficultyConfigs,
  createDefaultKeybinds,
  createDefaultProfile,
  createDefaultSettings,
} from './public/js/cars-data.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DEFAULT_PUBLIC_DIR = path.join(__dirname, 'public');
const DEFAULT_DATA_FILE = path.join(__dirname, 'data', 'db.json');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const VALID_SWATCH_HEXES = new Set(COLOR_SWATCHES.map((s) => s.hex.toLowerCase()));
const CAR_MAP = new Map(CAR_CATALOG.map((car) => [car.id, car]));

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function toNonNegativeNumber(value, fallback = 0) {
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    return fallback;
  }
  return num;
}

function toNonNegativeInt(value, fallback = 0) {
  return Math.floor(toNonNegativeNumber(value, fallback));
}

function clampSettingNumber(value, min, max, fallback) {
  if (value === undefined) return fallback;
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num * 100) / 100));
}

function sanitizeKeybinds(rawKeybinds, baseKeybinds = createDefaultKeybinds()) {
  const next = { ...baseKeybinds };
  if (!rawKeybinds || typeof rawKeybinds !== 'object' || Array.isArray(rawKeybinds)) {
    return next;
  }
  for (const action of Object.keys(baseKeybinds)) {
    const code = rawKeybinds[action];
    if (typeof code === 'string') {
      const trimmed = code.trim();
      if (/^[A-Za-z0-9]{1,24}$/.test(trimmed)) {
        next[action] = trimmed;
      }
    }
  }
  return next;
}

function sanitizeDifficultyConfigs(rawConfigs, baseConfigs = createDefaultDifficultyConfigs()) {
  const defaults = createDefaultDifficultyConfigs();
  const next = {};

  for (const mode of DIFFICULTY_MODES) {
    const baseMode = { ...defaults[mode], ...(baseConfigs?.[mode] || {}) };
    const patch =
      rawConfigs && typeof rawConfigs === 'object' && !Array.isArray(rawConfigs)
        ? rawConfigs[mode]
        : null;

    next[mode] = {
      lives: Math.round(clampSettingNumber(patch?.lives, 1, 5, baseMode.lives)),
      trafficDensity: clampSettingNumber(patch?.trafficDensity, 0.5, 1.8, baseMode.trafficDensity),
      trafficSpeed: clampSettingNumber(patch?.trafficSpeed, 0.6, 1.6, baseMode.trafficSpeed),
      rampRate: clampSettingNumber(patch?.rampRate, 0.5, 2.0, baseMode.rampRate),
      laneActivity: clampSettingNumber(patch?.laneActivity, 0.5, 2.0, baseMode.laneActivity),
    };
  }
  return next;
}

function sanitizeSettings(rawSettings = {}, baseSettings = createDefaultSettings()) {
  const defaults = createDefaultSettings();
  const base = {
    ...defaults,
    ...baseSettings,
    keybinds: {
      ...defaults.keybinds,
      ...(baseSettings?.keybinds || {}),
    },
    difficultyConfigs: sanitizeDifficultyConfigs(
      baseSettings?.difficultyConfigs,
      defaults.difficultyConfigs
    ),
  };
  const next = { ...base };

  for (const flag of ['soundEnabled', 'boostSfx', 'coinSfx', 'impactSfx', 'screenShake']) {
    if (typeof rawSettings[flag] === 'boolean') {
      next[flag] = rawSettings[flag];
    }
  }

  next.steerSensitivity = clampSettingNumber(rawSettings.steerSensitivity, 0.5, 2.0, base.steerSensitivity);
  next.speedScale = clampSettingNumber(rawSettings.speedScale, 0.6, 1.5, base.speedScale);
  next.throttleResponse = clampSettingNumber(rawSettings.throttleResponse, 0.5, 2.0, base.throttleResponse);
  next.brakePower = clampSettingNumber(rawSettings.brakePower, 0.5, 2.0, base.brakePower);
  next.boostPower = clampSettingNumber(rawSettings.boostPower, 0.6, 1.6, base.boostPower);

  if (
    rawSettings.onScreenController === 'auto' ||
    rawSettings.onScreenController === 'always' ||
    rawSettings.onScreenController === 'off'
  ) {
    next.onScreenController = rawSettings.onScreenController;
  }

  if (
    rawSettings.mobileControlStyle === 'both' ||
    rawSettings.mobileControlStyle === 'buttons' ||
    rawSettings.mobileControlStyle === 'drag'
  ) {
    next.mobileControlStyle = rawSettings.mobileControlStyle;
  }

  if (
    rawSettings.mobileLayout === 'right-handed' ||
    rawSettings.mobileLayout === 'left-handed'
  ) {
    next.mobileLayout = rawSettings.mobileLayout;
  }

  if (
    rawSettings.mobileButtonSize === 'compact' ||
    rawSettings.mobileButtonSize === 'normal' ||
    rawSettings.mobileButtonSize === 'large'
  ) {
    next.mobileButtonSize = rawSettings.mobileButtonSize;
  }

  if (typeof rawSettings.difficultyMode === 'string' && DIFFICULTY_MODES.includes(rawSettings.difficultyMode)) {
    next.difficultyMode = rawSettings.difficultyMode;
  }

  if (rawSettings.cityDetail === 'high' || rawSettings.cityDetail === 'low') {
    next.cityDetail = rawSettings.cityDetail;
  }

  next.keybinds = sanitizeKeybinds(rawSettings.keybinds, base.keybinds);
  next.difficultyConfigs = sanitizeDifficultyConfigs(
    rawSettings.difficultyConfigs,
    base.difficultyConfigs
  );
  return next;
}

function sanitizeProfile(raw = {}) {
  const defaults = createDefaultProfile();
  const unlockedSet = new Set(
    Array.isArray(raw.unlockedCars)
      ? raw.unlockedCars.filter((id) => CAR_MAP.has(id))
      : defaults.unlockedCars
  );
  unlockedSet.add('apex-gt');

  const selectedCar =
    typeof raw.selectedCar === 'string' && unlockedSet.has(raw.selectedCar)
      ? raw.selectedCar
      : 'apex-gt';

  const colorCandidate =
    typeof raw.selectedColor === 'string' ? raw.selectedColor.toLowerCase() : '';
  const selectedColor = VALID_SWATCH_HEXES.has(colorCandidate)
    ? colorCandidate
    : defaults.selectedColor;

  const rawTelemetry = raw.telemetry && typeof raw.telemetry === 'object' ? raw.telemetry : {};
  const recentRuns = Array.isArray(raw.recentRuns) ? raw.recentRuns.slice(0, 20) : [];
  const processedRunIds = Array.isArray(raw.processedRunIds)
    ? raw.processedRunIds.filter((id) => typeof id === 'string').slice(-200)
    : [];

  return {
    coins: toNonNegativeInt(raw.coins, 0),
    bestScore: toNonNegativeInt(raw.bestScore, 0),
    bestDistance: Math.round(toNonNegativeNumber(raw.bestDistance, 0) * 10) / 10,
    totalRuns: toNonNegativeInt(raw.totalRuns, 0),
    selectedCar,
    selectedColor,
    unlockedCars: Array.from(unlockedSet),
    telemetry: {
      distance: Math.round(toNonNegativeNumber(rawTelemetry.distance, 0) * 10) / 10,
      overtakes: toNonNegativeInt(rawTelemetry.overtakes, 0),
      nearMisses: toNonNegativeInt(rawTelemetry.nearMisses, 0),
      timeDriven: Math.round(toNonNegativeNumber(rawTelemetry.timeDriven, 0) * 10) / 10,
    },
    settings: sanitizeSettings(raw.settings, defaults.settings),
    recentRuns,
    processedRunIds,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  };
}

function toPublicProfile(profile) {
  const { processedRunIds, ...rest } = profile;
  return rest;
}

/**
 * File-backed profile store with serialized atomic writes so concurrent API calls
 * never corrupt persisted JSON data.
 */
export class ProfileStore {
  constructor(dataFilePath = DEFAULT_DATA_FILE) {
    this.dataFilePath = dataFilePath;
    this.writeChain = Promise.resolve();
    this.state = null;
  }

  async init() {
    if (this.state) return this.state;
    await fs.mkdir(path.dirname(this.dataFilePath), { recursive: true });
    try {
      const content = await fs.readFile(this.dataFilePath, 'utf8');
      const parsed = JSON.parse(content);
      this.state = {
        version: 1,
        profile: sanitizeProfile(parsed.profile || parsed),
      };
    } catch (error) {
      if (error.code !== 'ENOENT') {
        console.warn('[ProfileStore] Recovering from unreadable store file:', error.message);
      }
      this.state = {
        version: 1,
        profile: createDefaultProfile(),
      };
      await this.#persist();
    }
    return this.state;
  }

  async #persist() {
    const dir = path.dirname(this.dataFilePath);
    const tmpFile = path.join(dir, `${path.basename(this.dataFilePath)}.${crypto.randomUUID()}.tmp`);
    const payload = JSON.stringify(this.state, null, 2);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(tmpFile, payload, 'utf8');
    await fs.rename(tmpFile, this.dataFilePath);
  }

  async #enqueue(mutator) {
    const task = this.writeChain.then(async () => {
      await this.init();
      const result = await mutator(this.state.profile);
      await this.#persist();
      return result;
    });
    // Keep the chain healthy even if an individual validation throws
    this.writeChain = task.catch(() => {});
    return task;
  }

  async getProfile() {
    await this.init();
    return toPublicProfile(this.state.profile);
  }

  async recordRun(payload = {}) {
    if (!payload || typeof payload !== 'object') {
      throw new HttpError(400, 'Run telemetry payload must be a JSON object.');
    }

    const numericFields = ['score', 'coinsEarned', 'distance', 'overtakes', 'nearMisses', 'timeDriven'];
    for (const field of numericFields) {
      if (payload[field] !== undefined) {
        const val = Number(payload[field]);
        if (!Number.isFinite(val) || val < 0) {
          throw new HttpError(400, `Field "${field}" must be a non-negative number.`);
        }
      }
    }

    return this.#enqueue((profile) => {
      const runId =
        typeof payload.runId === 'string' && payload.runId.trim()
          ? payload.runId.trim()
          : crypto.randomUUID();

      if (profile.processedRunIds.includes(runId)) {
        return {
          duplicate: true,
          isNewBest: false,
          profile: toPublicProfile(profile),
        };
      }

      const score = toNonNegativeInt(payload.score, 0);
      const coinsEarned = toNonNegativeInt(payload.coinsEarned, 0);
      const distance = Math.round(toNonNegativeNumber(payload.distance, 0) * 10) / 10;
      const overtakes = toNonNegativeInt(payload.overtakes, 0);
      const nearMisses = toNonNegativeInt(payload.nearMisses, 0);
      const timeDriven = Math.round(toNonNegativeNumber(payload.timeDriven, 0) * 10) / 10;
      const carId =
        typeof payload.carId === 'string' && CAR_MAP.has(payload.carId)
          ? payload.carId
          : profile.selectedCar;

      const isNewBest = score > profile.bestScore;

      profile.coins += coinsEarned;
      profile.bestScore = Math.max(profile.bestScore, score);
      profile.bestDistance = Math.max(profile.bestDistance, distance);
      profile.totalRuns += 1;

      profile.telemetry.distance = Math.round((profile.telemetry.distance + distance) * 10) / 10;
      profile.telemetry.overtakes += overtakes;
      profile.telemetry.nearMisses += nearMisses;
      profile.telemetry.timeDriven =
        Math.round((profile.telemetry.timeDriven + timeDriven) * 10) / 10;

      profile.recentRuns.unshift({
        runId,
        score,
        coinsEarned,
        distance,
        overtakes,
        nearMisses,
        timeDriven,
        carId,
        timestamp: typeof payload.timestamp === 'string' ? payload.timestamp : new Date().toISOString(),
      });
      profile.recentRuns = profile.recentRuns.slice(0, 20);

      profile.processedRunIds.push(runId);
      if (profile.processedRunIds.length > 200) {
        profile.processedRunIds = profile.processedRunIds.slice(-200);
      }

      profile.updatedAt = new Date().toISOString();

      return {
        duplicate: false,
        isNewBest,
        profile: toPublicProfile(profile),
      };
    });
  }

  async updateSettings(payload = {}) {
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new HttpError(400, 'Settings payload must be a JSON object.');
    }

    return this.#enqueue((profile) => {
      profile.settings = sanitizeSettings(payload, profile.settings);
      profile.updatedAt = new Date().toISOString();
      return toPublicProfile(profile);
    });
  }

  async unlockCar(payload = {}) {
    const carId = payload?.carId;
    if (typeof carId !== 'string' || !CAR_MAP.has(carId)) {
      throw new HttpError(400, 'Unknown carId.');
    }
    const equip = payload.equip !== false;
    const car = CAR_MAP.get(carId);

    return this.#enqueue((profile) => {
      if (profile.unlockedCars.includes(carId)) {
        if (equip) {
          profile.selectedCar = carId;
          profile.updatedAt = new Date().toISOString();
        }
        return {
          alreadyUnlocked: true,
          profile: toPublicProfile(profile),
        };
      }

      if (profile.coins < car.cost) {
        throw new HttpError(400, `Insufficient coins. Need ${car.cost} coins to unlock ${car.name}.`);
      }

      profile.coins -= car.cost;
      profile.unlockedCars.push(carId);
      if (equip) {
        profile.selectedCar = carId;
      }
      profile.updatedAt = new Date().toISOString();

      return {
        alreadyUnlocked: false,
        profile: toPublicProfile(profile),
      };
    });
  }

  async equipCar(payload = {}) {
    if (!payload || typeof payload !== 'object') {
      throw new HttpError(400, 'Equip payload must be a JSON object.');
    }

    return this.#enqueue((profile) => {
      if (payload.carId !== undefined) {
        if (typeof payload.carId !== 'string' || !CAR_MAP.has(payload.carId)) {
          throw new HttpError(400, 'Unknown carId.');
        }
        if (!profile.unlockedCars.includes(payload.carId)) {
          throw new HttpError(400, 'Cannot equip a locked vehicle.');
        }
        profile.selectedCar = payload.carId;
      }

      if (payload.color !== undefined) {
        const normalized = typeof payload.color === 'string' ? payload.color.toLowerCase() : '';
        if (!VALID_SWATCH_HEXES.has(normalized)) {
          throw new HttpError(400, 'Invalid paint color.');
        }
        profile.selectedColor = normalized;
      }

      profile.updatedAt = new Date().toISOString();
      return toPublicProfile(profile);
    });
  }

  async resetProfile(payload = {}) {
    const preserveSettings = payload?.preserveSettings === true;

    return this.#enqueue((profile) => {
      const savedSettings = preserveSettings ? { ...profile.settings } : createDefaultSettings();
      const fresh = createDefaultProfile();
      fresh.settings = savedSettings;
      this.state.profile = fresh;
      return toPublicProfile(fresh);
    });
  }
}

async function readJsonBody(req) {
  const MAX_BYTES = 256 * 1024;
  let totalBytes = 0;
  const chunks = [];

  for await (const chunk of req) {
    totalBytes += chunk.length;
    if (totalBytes > MAX_BYTES) {
      throw new HttpError(413, 'Request body too large.');
    }
    chunks.push(chunk);
  }

  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) {
    return {};
  }
  try {
    return JSON.parse(raw);
  } catch {
    throw new HttpError(400, 'Invalid JSON request body.');
  }
}

function sendJson(res, statusCode, data) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(body);
}

async function serveStaticFile(reqPath, res, publicDir) {
  const cleanPath = reqPath === '/' ? '/index.html' : reqPath;
  const safePath = path.normalize(cleanPath).replace(/^(\.\.[/\\])+/, '');
  const resolved = path.resolve(publicDir, `.${path.sep}${safePath}`);

  if (!resolved.startsWith(path.resolve(publicDir))) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  try {
    const stat = await fs.stat(resolved);
    if (!stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }

    const ext = path.extname(resolved).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const data = await fs.readFile(resolved);
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-cache',
    });
    res.end(data);
  } catch (error) {
    if (error.code === 'ENOENT') {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Internal server error');
  }
}

export function createAppServer({
  dataFilePath = DEFAULT_DATA_FILE,
  publicDir = DEFAULT_PUBLIC_DIR,
} = {}) {
  const store = new ProfileStore(dataFilePath);

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = decodeURIComponent(url.pathname);

    if (req.method === 'OPTIONS') {
      res.writeHead(204, {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      });
      res.end();
      return;
    }

    if (pathname.startsWith('/api/')) {
      try {
        if (req.method === 'GET' && pathname === '/api/health') {
          sendJson(res, 200, { ok: true, timestamp: new Date().toISOString() });
          return;
        }

        if (req.method === 'GET' && pathname === '/api/profile') {
          const profile = await store.getProfile();
          sendJson(res, 200, { ok: true, profile });
          return;
        }

        if (
          req.method === 'POST' &&
          (pathname === '/api/telemetry' || pathname === '/api/runs')
        ) {
          const body = await readJsonBody(req);
          const result = await store.recordRun(body);
          sendJson(res, 200, { ok: true, ...result });
          return;
        }

        if (
          (req.method === 'PUT' || req.method === 'PATCH') &&
          pathname === '/api/settings'
        ) {
          const body = await readJsonBody(req);
          const profile = await store.updateSettings(body);
          sendJson(res, 200, { ok: true, profile });
          return;
        }

        if (req.method === 'POST' && pathname === '/api/garage/unlock') {
          const body = await readJsonBody(req);
          const result = await store.unlockCar(body);
          sendJson(res, 200, { ok: true, ...result });
          return;
        }

        if (
          (req.method === 'PUT' || req.method === 'PATCH') &&
          pathname === '/api/garage/equip'
        ) {
          const body = await readJsonBody(req);
          const profile = await store.equipCar(body);
          sendJson(res, 200, { ok: true, profile });
          return;
        }

        if (req.method === 'POST' && pathname === '/api/profile/reset') {
          const body = await readJsonBody(req);
          const profile = await store.resetProfile(body);
          sendJson(res, 200, { ok: true, profile });
          return;
        }

        sendJson(res, 404, { ok: false, error: 'API endpoint not found.' });
      } catch (error) {
        if (error instanceof HttpError) {
          sendJson(res, error.status, { ok: false, error: error.message });
          return;
        }
        console.error('[Server API Error]', error);
        sendJson(res, 500, { ok: false, error: 'Internal server error.' });
      }
      return;
    }

    if (req.method === 'GET' || req.method === 'HEAD') {
      await serveStaticFile(pathname, res, publicDir);
      return;
    }

    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method not allowed');
  });

  return { server, store };
}

export function listenWithFallback(server, startPort, allowFallback) {
  const maxPort = allowFallback ? startPort + 20 : startPort;

  return new Promise((resolve, reject) => {
    const tryListen = (port) => {
      const onError = (err) => {
        server.removeListener('listening', onListening);
        if (err.code === 'EADDRINUSE' && port < maxPort) {
          console.warn(`Port ${port} is already in use, trying port ${port + 1}...`);
          tryListen(port + 1);
          return;
        }
        if (err.code === 'EADDRINUSE') {
          const msg = `Port ${port} is already in use. Stop the process using it or run with a different port, e.g. $env:PORT=4000; node server.js`;
          console.error(msg);
          reject(err);
          return;
        }
        reject(err);
      };

      const onListening = () => {
        server.removeListener('error', onError);
        const addr = server.address();
        const boundPort = typeof addr === 'object' && addr ? addr.port : port;
        console.log(`Apex Highway Traffic Racer server running at http://localhost:${boundPort}`);
        const ifaces = os.networkInterfaces();
        for (const list of Object.values(ifaces)) {
          const ipv4 = list?.find((item) => item.family === 'IPv4' && !item.internal);
          if (ipv4) {
            console.log(`Mobile / LAN URL: http://${ipv4.address}:${boundPort}`);
            break;
          }
        }
        resolve(boundPort);
      };

      server.once('error', onError);
      server.once('listening', onListening);
      server.listen(port);
    };

    tryListen(startPort);
  });
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  const explicitPort = process.env.PORT ? Number(process.env.PORT) : null;
  const startPort = explicitPort || 3000;
  const { server, store } = createAppServer();
  store
    .init()
    .then(() => listenWithFallback(server, startPort, !explicitPort))
    .catch(() => {
      process.exit(1);
    });
}
