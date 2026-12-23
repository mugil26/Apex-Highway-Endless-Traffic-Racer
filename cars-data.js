/**
 * Shared vehicle catalog, paint swatches, and default profile schema.
 * Imported by both the Node.js backend (for validation/pricing) and the frontend.
 */

export const COLOR_SWATCHES = [
  { id: 'factory', name: 'Factory Livery', hex: 'factory' },
  { id: 'rosso', name: 'Rosso Corsa', hex: '#ef4444' },
  { id: 'giallo', name: 'Giallo Modena', hex: '#f59e0b' },
  { id: 'mantis', name: 'Verde Mantis', hex: '#84cc16' },
  { id: 'papaya', name: 'Papaya Spark', hex: '#f97316' },
  { id: 'sky', name: 'Electric Sky', hex: '#38bdf8' },
  { id: 'emerald', name: 'Emerald Viper', hex: '#10b981' },
  { id: 'violet', name: 'Neon Violet', hex: '#a855f7' },
  { id: 'pearl', name: 'Pearl White', hex: '#f1f5f9' },
];

export const CAR_CATALOG = [
  {
    id: 'apex-gt',
    name: 'Rosso 488 GT',
    category: 'FERRARI GT',
    tagline: 'Mid-engine Italian berlinetta with Tricolore stripe, glass V8 bay & quad tails.',
    cost: 0,
    style: 'ferrari',
    defaultColor: '#dc2626',
    accentColor: '#facc15',
    number: null,
    stats: {
      speed: 7,
      handling: 7,
      boost: 7,
    },
    tuning: {
      cruiseSpeed: 540,
      maxSpeed: 820,
      boostSpeed: 1120,
      steerSpeed: 420,
      boostDuration: 1.6,
      boostDrainRate: 44,
      boostRechargeRate: 14,
    },
  },
  {
    id: 'volt-s4',
    name: 'Huracan Evo',
    category: 'LAMBORGHINI V10',
    tagline: 'Sharp stealth-wedge V10 supercar with Y-LED fangs, carbon hood & rear louvers.',
    cost: 120,
    style: 'lamborghini',
    defaultColor: '#84cc16',
    accentColor: '#0f172a',
    number: null,
    stats: {
      speed: 8,
      handling: 9,
      boost: 7,
    },
    tuning: {
      cruiseSpeed: 565,
      maxSpeed: 860,
      boostSpeed: 1170,
      steerSpeed: 505,
      boostDuration: 1.65,
      boostDrainRate: 42,
      boostRechargeRate: 16,
    },
  },
  {
    id: 'crimson-viper',
    name: 'Scuderia GP-1',
    category: 'FORMULA 1',
    tagline: 'Open-wheel F1 racer with exposed slicks, Halo cockpit, #16 livery & DRS wing.',
    cost: 280,
    style: 'f1',
    defaultColor: '#f97316',
    accentColor: '#38bdf8',
    number: '16',
    stats: {
      speed: 9,
      handling: 9,
      boost: 9,
    },
    tuning: {
      cruiseSpeed: 600,
      maxSpeed: 930,
      boostSpeed: 1280,
      steerSpeed: 505,
      boostDuration: 1.85,
      boostDrainRate: 38,
      boostRechargeRate: 17,
    },
  },
  {
    id: 'titan-v8',
    name: 'GT3 Cup RS',
    category: 'GT3 ENDURANCE',
    tagline: 'Track endurance racer with yellow oval headlights, #91 roundel & swan-neck wing.',
    cost: 420,
    style: 'gt3',
    defaultColor: '#f1f5f9',
    accentColor: '#0ea5e9',
    number: '91',
    stats: {
      speed: 9,
      handling: 8,
      boost: 9,
    },
    tuning: {
      cruiseSpeed: 590,
      maxSpeed: 910,
      boostSpeed: 1270,
      steerSpeed: 475,
      boostDuration: 2.0,
      boostDrainRate: 34,
      boostRechargeRate: 19,
    },
  },
  {
    id: 'phantom-x',
    name: 'Chiron Hyper',
    category: 'W16 HYPERCAR',
    tagline: 'Two-tone W16 hypercar with C-line carbon split, quad LEDs & active airbrake.',
    cost: 600,
    style: 'hypercar',
    defaultColor: '#2563eb',
    accentColor: '#38bdf8',
    number: null,
    stats: {
      speed: 10,
      handling: 9,
      boost: 10,
    },
    tuning: {
      cruiseSpeed: 615,
      maxSpeed: 965,
      boostSpeed: 1345,
      steerSpeed: 520,
      boostDuration: 2.2,
      boostDrainRate: 31,
      boostRechargeRate: 21,
    },
  },
  {
    id: 'valkyrie-lm',
    name: 'Apex 9X Le Mans',
    category: 'LE MANS LMP1',
    tagline: 'Prototype Le Mans racer with bubble canopy, #01 dorsal fin & split carbon wing.',
    cost: 850,
    style: 'lemans',
    defaultColor: '#1e293b',
    accentColor: '#facc15',
    number: '01',
    stats: {
      speed: 10,
      handling: 10,
      boost: 10,
    },
    tuning: {
      cruiseSpeed: 635,
      maxSpeed: 995,
      boostSpeed: 1390,
      steerSpeed: 550,
      boostDuration: 2.35,
      boostRechargeRate: 22,
      boostDrainRate: 30,
    },
  },
];

export function getCarById(carId) {
  return CAR_CATALOG.find((car) => car.id === carId) || CAR_CATALOG[0];
}

export function resolveCarPaint(carSpec, selectedColor) {
  if (!selectedColor || selectedColor === 'factory') {
    return carSpec?.defaultColor || '#dc2626';
  }
  return selectedColor;
}

export const DIFFICULTY_MODES = ['easy', 'normal', 'hard', 'custom'];

export function createDefaultDifficultyConfigs() {
  return {
    easy: {
      lives: 3,
      trafficDensity: 0.72,
      trafficSpeed: 0.82,
      rampRate: 0.65,
      laneActivity: 0.65,
    },
    normal: {
      lives: 2,
      trafficDensity: 1.0,
      trafficSpeed: 1.0,
      rampRate: 1.0,
      laneActivity: 1.0,
    },
    hard: {
      lives: 1,
      trafficDensity: 1.42,
      trafficSpeed: 1.24,
      rampRate: 1.5,
      laneActivity: 1.45,
    },
    custom: {
      lives: 2,
      trafficDensity: 1.15,
      trafficSpeed: 1.1,
      rampRate: 1.15,
      laneActivity: 1.2,
    },
  };
}

export function createDefaultKeybinds() {
  return {
    steerLeft: 'ArrowLeft',
    steerRight: 'ArrowRight',
    throttle: 'ArrowUp',
    brake: 'ArrowDown',
    boost: 'Space',
  };
}

export function createDefaultSettings() {
  return {
    soundEnabled: true,
    boostSfx: true,
    coinSfx: true,
    impactSfx: true,
    steerSensitivity: 1.0,
    speedScale: 1.0,
    throttleResponse: 1.0,
    brakePower: 1.0,
    boostPower: 1.0,
    onScreenController: 'auto',
    mobileControlStyle: 'both',
    mobileLayout: 'right-handed',
    mobileButtonSize: 'normal',
    keybinds: createDefaultKeybinds(),
    difficultyMode: 'normal',
    difficultyConfigs: createDefaultDifficultyConfigs(),
    screenShake: true,
    cityDetail: 'high',
  };
}

export function createDefaultProfile() {
  return {
    coins: 0,
    bestScore: 0,
    bestDistance: 0,
    totalRuns: 0,
    selectedCar: 'apex-gt',
    selectedColor: 'factory',
    unlockedCars: ['apex-gt'],
    telemetry: {
      distance: 0,
      overtakes: 0,
      nearMisses: 0,
      timeDriven: 0,
    },
    settings: createDefaultSettings(),
    recentRuns: [],
    processedRunIds: [],
    updatedAt: new Date().toISOString(),
  };
}
