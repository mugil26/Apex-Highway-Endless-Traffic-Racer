/**
 * Stylized top-down vehicle rendering helpers for both the highway Canvas
 * and the Garage showroom previews.
 * Six distinct silhouettes: Ferrari GT, Lamborghini V10, Formula 1, GT3 Endurance,
 * W16 Hypercar, and Le Mans LMP1 Prototype.
 */

export function roundedRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function shadeHex(hex, amount) {
  if (typeof hex !== 'string' || !hex.startsWith('#')) {
    return '#dc2626';
  }
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  if (Number.isNaN(num)) return '#dc2626';
  const r = Math.min(255, Math.max(0, ((num >> 16) & 255) + amount));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 255) + amount));
  const b = Math.min(255, Math.max(0, (num & 255) + amount));
  return `rgb(${r}, ${g}, ${b})`;
}

function makeBodyGradient(ctx, w, color) {
  const grad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  grad.addColorStop(0, shadeHex(color, -36));
  grad.addColorStop(0.3, color);
  grad.addColorStop(0.5, shadeHex(color, 30));
  grad.addColorStop(0.7, color);
  grad.addColorStop(1, shadeHex(color, -36));
  return grad;
}

function drawTuckedWheels(ctx, w, h, frontScale = 0.52, rearScale = 0.54) {
  ctx.fillStyle = '#090d16';
  for (const [wx, wy] of [
    [-w * frontScale, -h * 0.34],
    [w * frontScale - 5, -h * 0.34],
    [-w * rearScale, h * 0.16],
    [w * rearScale - 5, h * 0.16],
  ]) {
    roundedRectPath(ctx, wx, wy, 5, 14, 2);
    ctx.fill();
  }
}

function drawHeadlightCones(ctx, w, h, boosting) {
  const beamLen = boosting ? 140 : 105;
  const beamGrad = ctx.createLinearGradient(0, -h / 2, 0, -h / 2 - beamLen);
  beamGrad.addColorStop(0, boosting ? 'rgba(186, 230, 253, 0.16)' : 'rgba(254, 249, 195, 0.11)');
  beamGrad.addColorStop(1, 'rgba(254, 249, 195, 0)');

  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(-w * 0.34, -h / 2 + 4);
  ctx.lineTo(-w * 0.78, -h / 2 - beamLen);
  ctx.lineTo(w * 0.78, -h / 2 - beamLen);
  ctx.lineTo(w * 0.34, -h / 2 + 4);
  ctx.closePath();
  ctx.fill();
}

function drawBoostFlames(ctx, w, h, time, singleCenter = false) {
  const flicker = 0.85 + Math.sin(time * 65) * 0.22 + Math.random() * 0.16;
  const flameLen = (28 + Math.random() * 14) * flicker;
  const offsets = singleCenter ? [0] : [-w * 0.2, w * 0.2];

  for (const ox of offsets) {
    const outerGrad = ctx.createLinearGradient(ox, h / 2 - 2, ox, h / 2 + flameLen);
    outerGrad.addColorStop(0, '#ffffff');
    outerGrad.addColorStop(0.28, '#38bdf8');
    outerGrad.addColorStop(0.7, '#3b82f6');
    outerGrad.addColorStop(1, 'rgba(59, 130, 246, 0)');

    ctx.fillStyle = outerGrad;
    ctx.beginPath();
    ctx.moveTo(ox - (singleCenter ? 6 : 4.5), h / 2 - 2);
    ctx.lineTo(ox, h / 2 + flameLen);
    ctx.lineTo(ox + (singleCenter ? 6 : 4.5), h / 2 - 2);
    ctx.closePath();
    ctx.fill();
  }
}

function drawBrakeGlow(ctx, w, h) {
  ctx.fillStyle = 'rgba(239, 68, 68, 0.38)';
  ctx.beginPath();
  ctx.arc(-w * 0.28, h / 2, 10, 0, Math.PI * 2);
  ctx.arc(w * 0.28, h / 2, 10, 0, Math.PI * 2);
  ctx.fill();
}

function drawRaceNumber(ctx, text, x, y, size = 8, bg = null, fg = '#f8fafc') {
  if (!text) return;
  if (bg) {
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(x, y, size * 0.85, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = fg;
  ctx.font = `900 ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5);
}

/**
 * 1. Ferrari-inspired GT: sculpted haunches, Italian Tricolore stripe, Scuderia badge,
 * glass V8 engine bay with metallic red valve covers, and 4 circular taillights.
 */
function drawFerrariCar(ctx, { w, h, color, braking }) {
  drawTuckedWheels(ctx, w, h, 0.52, 0.54);

  // Carbon front splitter & rear quad-exhaust diffuser
  ctx.fillStyle = '#0f172a';
  roundedRectPath(ctx, -w * 0.45, -h / 2 - 2, w * 0.9, 7, 3);
  ctx.fill();
  roundedRectPath(ctx, -w * 0.44, h / 2 - 4, w * 0.88, 6, 2);
  ctx.fill();

  // Sculpted pinched-waist Ferrari body
  ctx.fillStyle = makeBodyGradient(ctx, w, color);
  ctx.beginPath();
  ctx.moveTo(0, -h / 2);
  ctx.bezierCurveTo(w * 0.36, -h / 2, w * 0.48, -h * 0.38, w * 0.46, -h * 0.14);
  ctx.quadraticCurveTo(w * 0.42, 0, w * 0.51, h * 0.2);
  ctx.quadraticCurveTo(w * 0.51, h * 0.44, w * 0.4, h / 2);
  ctx.lineTo(-w * 0.4, h / 2);
  ctx.quadraticCurveTo(-w * 0.51, h * 0.44, -w * 0.51, h * 0.2);
  ctx.quadraticCurveTo(-w * 0.42, 0, -w * 0.46, -h * 0.14);
  ctx.bezierCurveTo(-w * 0.48, -h * 0.38, -w * 0.36, -h / 2, 0, -h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Italian Tricolore center racing stripe
  ctx.fillStyle = '#16a34a';
  ctx.fillRect(-3.6, -h / 2 + 2, 2.4, h - 6);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(-1.2, -h / 2 + 2, 2.4, h - 6);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(1.2, -h / 2 + 2, 2.4, h - 6);

  // Twin hood aero extractor vents + Scuderia yellow shield
  ctx.fillStyle = '#0f172a';
  roundedRectPath(ctx, -w * 0.22, -h * 0.39, 5, 8, 2);
  ctx.fill();
  roundedRectPath(ctx, w * 0.22 - 5, -h * 0.39, 5, 8, 2);
  ctx.fill();
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(0, -h * 0.43);
  ctx.lineTo(2.6, -h * 0.47);
  ctx.lineTo(-2.6, -h * 0.47);
  ctx.closePath();
  ctx.fill();

  // Side intake scoops
  ctx.fillStyle = '#0b1120';
  roundedRectPath(ctx, -w * 0.48, h * 0.03, 4.5, 11, 2);
  ctx.fill();
  roundedRectPath(ctx, w * 0.48 - 4.5, h * 0.03, 4.5, 11, 2);
  ctx.fill();

  // Teardrop glass cabin + roof
  ctx.fillStyle = '#090f1d';
  ctx.beginPath();
  ctx.moveTo(0, -h * 0.27);
  ctx.quadraticCurveTo(w * 0.38, -h * 0.24, w * 0.34, h * 0.08);
  ctx.lineTo(w * 0.24, h * 0.17);
  ctx.lineTo(-w * 0.24, h * 0.17);
  ctx.lineTo(-w * 0.34, h * 0.08);
  ctx.quadraticCurveTo(-w * 0.38, -h * 0.24, 0, -h * 0.27);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = shadeHex(color, -8);
  roundedRectPath(ctx, -w * 0.22, -h * 0.12, w * 0.44, h * 0.19, 5);
  ctx.fill();
  // Keep tricolore visible across roof
  ctx.fillStyle = '#16a34a';
  ctx.fillRect(-3.6, -h * 0.12, 2.4, h * 0.19);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(-1.2, -h * 0.12, 2.4, h * 0.19);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(1.2, -h * 0.12, 2.4, h * 0.19);

  // Glass V8 rear engine deck revealing red valve covers & plenum
  ctx.fillStyle = '#0b1120';
  roundedRectPath(ctx, -w * 0.26, h * 0.18, w * 0.52, h * 0.23, 4);
  ctx.fill();
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(-w * 0.18, h * 0.21, w * 0.12, h * 0.16);
  ctx.fillRect(w * 0.06, h * 0.21, w * 0.12, h * 0.16);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(-w * 0.03, h * 0.2, w * 0.06, h * 0.18);

  // Swept vertical LED headlights
  ctx.fillStyle = '#fef9c3';
  ctx.beginPath();
  ctx.ellipse(-w * 0.31, -h * 0.41, 2.6, 5.8, -0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(w * 0.31, -h * 0.41, 2.6, 5.8, 0.25, 0, Math.PI * 2);
  ctx.fill();

  // 4 circular glowing red taillights
  ctx.fillStyle = braking ? '#ff2a2a' : '#ef4444';
  for (const tx of [-w * 0.32, -w * 0.19, w * 0.19, w * 0.32]) {
    ctx.beginPath();
    ctx.arc(tx, h / 2 - 4, 2.7, 0, Math.PI * 2);
    ctx.fill();
  }
  if (braking) drawBrakeGlow(ctx, w, h);

  // Side mirrors
  ctx.fillStyle = shadeHex(color, -20);
  roundedRectPath(ctx, -w * 0.54, -h * 0.14, 5, 6, 2);
  ctx.fill();
  roundedRectPath(ctx, w * 0.54 - 5, -h * 0.14, 5, 6, 2);
  ctx.fill();
}

/**
 * 2. Lamborghini stealth wedge: razor-sharp hexagonal nose, matte carbon hood wedge,
 * Y-LED fang headlights, side blades, and stepped V10 engine louvers.
 */
function drawLamborghiniCar(ctx, { w, h, color, braking }) {
  drawTuckedWheels(ctx, w, h, 0.53, 0.55);

  // Carbon chin splitter
  ctx.fillStyle = '#090d16';
  ctx.beginPath();
  ctx.moveTo(-w * 0.36, -h / 2 - 2.5);
  ctx.lineTo(w * 0.36, -h / 2 - 2.5);
  ctx.lineTo(w * 0.49, -h * 0.39);
  ctx.lineTo(-w * 0.49, -h * 0.39);
  ctx.closePath();
  ctx.fill();

  // Razor-sharp angular wedge polygon
  ctx.fillStyle = makeBodyGradient(ctx, w, color);
  ctx.beginPath();
  ctx.moveTo(-w * 0.23, -h / 2);
  ctx.lineTo(w * 0.23, -h / 2);
  ctx.lineTo(w * 0.48, -h * 0.35);
  ctx.lineTo(w * 0.52, -h * 0.04);
  ctx.lineTo(w * 0.46, h * 0.06);
  ctx.lineTo(w * 0.53, h * 0.39);
  ctx.lineTo(w * 0.41, h / 2);
  ctx.lineTo(-w * 0.41, h / 2);
  ctx.lineTo(-w * 0.53, h * 0.39);
  ctx.lineTo(-w * 0.46, h * 0.06);
  ctx.lineTo(-w * 0.52, -h * 0.04);
  ctx.lineTo(-w * 0.48, -h * 0.35);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Matte-black stealth hood wedge & carbon side rocker blades
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(-w * 0.14, -h / 2 + 1);
  ctx.lineTo(w * 0.14, -h / 2 + 1);
  ctx.lineTo(w * 0.22, -h * 0.28);
  ctx.lineTo(-w * 0.22, -h * 0.28);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-w * 0.51, -h * 0.02, 3.5, h * 0.4);
  ctx.fillRect(w * 0.51 - 3.5, -h * 0.02, 3.5, h * 0.4);

  // Faceted stealth cabin & forged-carbon roof
  ctx.fillStyle = '#070b14';
  ctx.beginPath();
  ctx.moveTo(-w * 0.19, -h * 0.28);
  ctx.lineTo(w * 0.19, -h * 0.28);
  ctx.lineTo(w * 0.36, -h * 0.08);
  ctx.lineTo(w * 0.32, h * 0.15);
  ctx.lineTo(-w * 0.32, h * 0.15);
  ctx.lineTo(-w * 0.36, -h * 0.08);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.moveTo(-w * 0.14, -h * 0.12);
  ctx.lineTo(w * 0.14, -h * 0.12);
  ctx.lineTo(w * 0.23, h * 0.09);
  ctx.lineTo(-w * 0.23, h * 0.09);
  ctx.closePath();
  ctx.fill();

  // Stepped matte-black rear engine louvers
  ctx.fillStyle = '#0b1120';
  for (let i = 0; i < 4; i += 1) {
    const lw = w * (0.48 - i * 0.055);
    const ly = h * (0.17 + i * 0.058);
    ctx.fillRect(-lw / 2, ly, lw, 3.3);
  }

  // Twin central hex exhausts + diffuser
  ctx.fillStyle = '#090d16';
  ctx.fillRect(-w * 0.34, h / 2 - 3, w * 0.68, 3);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(-5, h / 2 - 3.5, 4, 3);
  ctx.fillRect(1, h / 2 - 3.5, 4, 3);

  // Signature Lamborghini glowing Y-LED headlights
  ctx.strokeStyle = '#fef9c3';
  ctx.lineWidth = 2.1;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * w * 0.25, -h * 0.45);
    ctx.lineTo(side * w * 0.34, -h * 0.39);
    ctx.lineTo(side * w * 0.43, -h * 0.37);
    ctx.moveTo(side * w * 0.34, -h * 0.39);
    ctx.lineTo(side * w * 0.31, -h * 0.32);
    ctx.stroke();
  }

  // Y-bar taillights
  ctx.fillStyle = braking ? '#ff2a2a' : '#ef4444';
  roundedRectPath(ctx, -w * 0.41, h / 2 - 5, 11, 3.2, 1);
  ctx.fill();
  roundedRectPath(ctx, w * 0.41 - 11, h / 2 - 5, 11, 3.2, 1);
  ctx.fill();
  if (braking) drawBrakeGlow(ctx, w, h);

  // Angular carbon mirrors
  ctx.fillStyle = '#0f172a';
  roundedRectPath(ctx, -w * 0.56, -h * 0.14, 5, 5, 1);
  ctx.fill();
  roundedRectPath(ctx, w * 0.56 - 5, -h * 0.14, 5, 5, 1);
  ctx.fill();
}

/**
 * 3. Open-Wheel Formula 1 car: wide swept front wing, huge exposed slicks with Pirelli
 * sidewalls & carbon wishbones, slim needle nose (#16), sidepods, helmet + Halo, DRS wing.
 */
function drawFormulaCar(ctx, { w, h, color, accentColor, number, braking, time }) {
  const wheelW = 9.5;
  const wheelH = 16.5;

  // Exposed double-wishbone suspension arms
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.moveTo(-w * 0.45, -h * 0.27);
  ctx.lineTo(w * 0.45, -h * 0.27);
  ctx.moveTo(-w * 0.45, -h * 0.19);
  ctx.lineTo(w * 0.45, -h * 0.19);
  ctx.moveTo(-w * 0.46, h * 0.25);
  ctx.lineTo(w * 0.46, h * 0.25);
  ctx.moveTo(-w * 0.46, h * 0.33);
  ctx.lineTo(w * 0.46, h * 0.33);
  ctx.stroke();

  // Wide exposed racing slicks with Pirelli red sidewall rings
  const tires = [
    [-w * 0.57, -h * 0.33],
    [w * 0.57 - wheelW, -h * 0.33],
    [-w * 0.58, h * 0.18],
    [w * 0.58 - wheelW, h * 0.18],
  ];
  for (const [tx, ty] of tires) {
    ctx.fillStyle = '#090d16';
    roundedRectPath(ctx, tx, ty, wheelW, wheelH, 3);
    ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(tx + 2, ty + 2, wheelW - 4, wheelH - 4);
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(tx + 1.2, ty + 1.6, wheelW - 2.4, wheelH - 3.2);
  }

  // Ground-effect Venturi carbon floor
  ctx.fillStyle = '#0b0f19';
  roundedRectPath(ctx, -w * 0.37, -h * 0.08, w * 0.74, h * 0.43, 4);
  ctx.fill();

  // Swept wide multi-element front wing + endplates
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(-w * 0.56, -h / 2 + 4);
  ctx.lineTo(0, -h / 2 - 2);
  ctx.lineTo(w * 0.56, -h / 2 + 4);
  ctx.lineTo(w * 0.56, -h / 2 + 13);
  ctx.lineTo(0, -h / 2 + 8);
  ctx.lineTo(-w * 0.56, -h / 2 + 13);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-w * 0.54, -h / 2 + 6);
  ctx.lineTo(0, -h / 2 + 1);
  ctx.lineTo(w * 0.54, -h / 2 + 6);
  ctx.lineTo(w * 0.54, -h / 2 + 9.5);
  ctx.lineTo(0, -h / 2 + 4.5);
  ctx.lineTo(-w * 0.54, -h / 2 + 9.5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = accentColor;
  ctx.fillRect(-w * 0.57, -h / 2 + 2, 2.8, 12);
  ctx.fillRect(w * 0.57 - 2.8, -h / 2 + 2, 2.8, 12);

  // Needle nose cone + sculpted Coke-bottle sidepods
  ctx.fillStyle = makeBodyGradient(ctx, w * 0.72, color);
  ctx.beginPath();
  ctx.moveTo(-w * 0.08, -h / 2 + 1);
  ctx.lineTo(w * 0.08, -h / 2 + 1);
  ctx.lineTo(w * 0.13, -h * 0.14);
  ctx.quadraticCurveTo(w * 0.37, -h * 0.1, w * 0.35, h * 0.12);
  ctx.quadraticCurveTo(w * 0.24, h * 0.32, w * 0.1, h * 0.42);
  ctx.lineTo(-w * 0.1, h * 0.42);
  ctx.quadraticCurveTo(-w * 0.24, h * 0.32, -w * 0.35, h * 0.12);
  ctx.quadraticCurveTo(-w * 0.37, -h * 0.1, -w * 0.13, -h * 0.14);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Team sponsor stripe along sidepods
  ctx.fillStyle = accentColor;
  ctx.fillRect(-w * 0.28, -h * 0.01, 4, h * 0.18);
  ctx.fillRect(w * 0.28 - 4, -h * 0.01, 4, h * 0.18);

  // Sidepod cooling intake mouths
  ctx.fillStyle = '#090d16';
  roundedRectPath(ctx, -w * 0.32, -h * 0.1, w * 0.14, 5, 2);
  ctx.fill();
  roundedRectPath(ctx, w * 0.18, -h * 0.1, w * 0.14, 5, 2);
  ctx.fill();

  // Racing number on nose cone
  drawRaceNumber(ctx, number || '16', 0, -h * 0.28, 7.5, null, '#ffffff');

  // Open cockpit well + driver helmet + Titanium Halo
  ctx.fillStyle = '#070b12';
  roundedRectPath(ctx, -w * 0.12, -h * 0.13, w * 0.24, h * 0.22, 6);
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(0, -h * 0.02, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(-3.4, -h * 0.02 - 4, 6.8, 2.5);

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(0, -h * 0.14);
  ctx.lineTo(0, -h * 0.07);
  ctx.moveTo(-w * 0.11, h * 0.04);
  ctx.quadraticCurveTo(-w * 0.12, -h * 0.08, 0, -h * 0.08);
  ctx.quadraticCurveTo(w * 0.12, -h * 0.08, w * 0.11, h * 0.04);
  ctx.stroke();

  // Roll-hoop airbox + dorsal shark fin
  ctx.fillStyle = '#0f172a';
  roundedRectPath(ctx, -3.5, h * 0.08, 7, 6, 2);
  ctx.fill();
  ctx.fillStyle = shadeHex(color, -18);
  ctx.fillRect(-1.5, h * 0.13, 3, h * 0.28);

  // Wide DRS rear wing + endplates + central rain light
  ctx.fillStyle = '#090d16';
  roundedRectPath(ctx, -w * 0.5, h / 2 - 11, w * 1.0, 9.5, 2);
  ctx.fill();
  ctx.fillStyle = color;
  ctx.fillRect(-w * 0.47, h / 2 - 9, w * 0.94, 3.5);
  ctx.fillStyle = accentColor;
  ctx.fillRect(-w * 0.51, h / 2 - 12, 2.8, 11.5);
  ctx.fillRect(w * 0.51 - 2.8, h / 2 - 12, 2.8, 11.5);

  const rainOn = braking || Math.sin(time * 12) > 0.2;
  ctx.fillStyle = rainOn ? '#ff2a2a' : '#991b1b';
  roundedRectPath(ctx, -2.5, h / 2 - 3, 5, 3, 1);
  ctx.fill();
  if (braking) {
    ctx.fillStyle = 'rgba(239, 68, 68, 0.42)';
    ctx.beginPath();
    ctx.arc(0, h / 2, 11, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * 4. Porsche GT3 Cup RS endurance racer: widebody flat-nose arches, fender louvers,
 * yellow oval endurance headlights, Gulf/Martini twin stripe, #91 roundel, giant GT wing.
 */
function drawGt3Car(ctx, { w, h, color, accentColor, number, braking }) {
  drawTuckedWheels(ctx, w, h, 0.54, 0.55);

  // Front aero lip
  ctx.fillStyle = '#0b1120';
  roundedRectPath(ctx, -w * 0.44, -h / 2 - 2, w * 0.88, 7, 4);
  ctx.fill();

  // Widebody rounded Porsche silhouette
  ctx.fillStyle = makeBodyGradient(ctx, w, color);
  ctx.beginPath();
  ctx.moveTo(0, -h / 2);
  ctx.bezierCurveTo(w * 0.44, -h / 2, w * 0.5, -h * 0.34, w * 0.48, -h * 0.14);
  ctx.lineTo(w * 0.48, h * 0.14);
  ctx.quadraticCurveTo(w * 0.53, h * 0.38, w * 0.43, h / 2);
  ctx.lineTo(-w * 0.43, h / 2);
  ctx.quadraticCurveTo(-w * 0.53, h * 0.38, -w * 0.48, h * 0.14);
  ctx.lineTo(-w * 0.48, -h * 0.14);
  ctx.bezierCurveTo(-w * 0.5, -h * 0.34, -w * 0.44, -h / 2, 0, -h / 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  // Asymmetric dual motorsport stripes
  ctx.fillStyle = accentColor;
  ctx.fillRect(-w * 0.14, -h / 2 + 2, 5, h - 5);
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(-w * 0.14 + 6, -h / 2 + 2, 2.5, h - 5);

  // Front fender aero louvers
  ctx.fillStyle = '#0f172a';
  for (let i = 0; i < 3; i += 1) {
    ctx.fillRect(-w * 0.43, -h * 0.33 + i * 3.5, 6, 1.8);
    ctx.fillRect(w * 0.43 - 6, -h * 0.33 + i * 3.5, 6, 1.8);
  }

  // Oval glass cabin + visible rollbar hint
  ctx.fillStyle = '#090d16';
  roundedRectPath(ctx, -w * 0.34, -h * 0.22, w * 0.68, h * 0.48, 10);
  ctx.fill();
  ctx.fillStyle = shadeHex(color, -8);
  roundedRectPath(ctx, -w * 0.26, -h * 0.1, w * 0.52, h * 0.24, 6);
  ctx.fill();

  // Racing roundel number on hood
  drawRaceNumber(ctx, number || '91', w * 0.08, -h * 0.33, 7, '#0f172a', '#ffffff');

  // Signature yellow oval endurance headlights
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.ellipse(-w * 0.33, -h * 0.39, 3.6, 5.5, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(w * 0.33, -h * 0.39, 3.6, 5.5, 0.15, 0, Math.PI * 2);
  ctx.fill();

  // Full-width glowing red LED rear light bar
  ctx.fillStyle = braking ? '#ff2a2a' : '#ef4444';
  roundedRectPath(ctx, -w * 0.41, h / 2 - 6, w * 0.82, 3.5, 2);
  ctx.fill();
  if (braking) drawBrakeGlow(ctx, w, h);

  // Giant swan-neck carbon GT3 rear wing
  ctx.fillStyle = '#090d16';
  roundedRectPath(ctx, -w * 0.56, h / 2 - 12, w * 1.12, 7, 2);
  ctx.fill();
  ctx.fillStyle = accentColor;
  ctx.fillRect(-w * 0.57, h / 2 - 13, 3, 9);
  ctx.fillRect(w * 0.57 - 3, h / 2 - 13, 3, 9);
}

/**
 * 5. Bugatti W16 Hypercar: wide two-tone C-line duotone body, central horseshoe nose,
 * quad-dot LEDs, exposed brushed-titanium W16 spine, and active airbrake wing.
 */
function drawHypercar(ctx, { w, h, color, accentColor, boosting, braking }) {
  const bw = w * 1.06;
  drawTuckedWheels(ctx, bw, h, 0.52, 0.53);

  // Base carbon-midnight front body
  ctx.fillStyle = '#0f172a';
  roundedRectPath(ctx, -bw / 2, -h / 2, bw, h, 14);
  ctx.fill();

  // Glossy painted rear C-section wrap
  ctx.fillStyle = makeBodyGradient(ctx, bw, color);
  ctx.beginPath();
  ctx.moveTo(-bw * 0.2, -h / 2 + 1);
  ctx.lineTo(bw * 0.2, -h / 2 + 1);
  ctx.lineTo(bw * 0.26, -h * 0.14);
  ctx.quadraticCurveTo(bw * 0.5, -h * 0.04, bw * 0.5, h * 0.16);
  ctx.lineTo(bw * 0.5, h * 0.44);
  ctx.quadraticCurveTo(bw * 0.46, h / 2, bw * 0.34, h / 2);
  ctx.lineTo(-bw * 0.34, h / 2);
  ctx.quadraticCurveTo(-bw * 0.46, h / 2, -bw * 0.5, h * 0.44);
  ctx.lineTo(-bw * 0.5, h * 0.16);
  ctx.quadraticCurveTo(-bw * 0.5, -h * 0.04, -bw * 0.26, -h * 0.14);
  ctx.closePath();
  ctx.fill();

  // Signature Bugatti glowing C-line trim
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(-bw * 0.28, h * 0.08, 12, Math.PI * 0.65, Math.PI * 1.45);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(bw * 0.28, h * 0.08, 12, -Math.PI * 0.45, Math.PI * 0.35);
  ctx.stroke();

  // Central horseshoe nose grille
  ctx.fillStyle = '#020617';
  roundedRectPath(ctx, -6, -h / 2, 12, 8, 4);
  ctx.fill();
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Tear-drop jet canopy
  ctx.fillStyle = '#070b14';
  roundedRectPath(ctx, -bw * 0.31, -h * 0.24, bw * 0.62, h * 0.38, 11);
  ctx.fill();
  ctx.fillStyle = shadeHex(color, -10);
  roundedRectPath(ctx, -bw * 0.18, -h * 0.1, bw * 0.36, h * 0.16, 6);
  ctx.fill();

  // Exposed brushed-titanium W16 twin-turbo spine
  ctx.fillStyle = '#94a3b8';
  roundedRectPath(ctx, -bw * 0.16, h * 0.16, bw * 0.32, h * 0.22, 3);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-2, h * 0.17, 4, h * 0.2);

  // Quad-dot horizontal LED headlights
  ctx.fillStyle = '#e0f2fe';
  for (let d = 0; d < 4; d += 1) {
    ctx.fillRect(-bw * 0.41 + d * 2.5, -h * 0.42, 1.8, 3);
    ctx.fillRect(bw * 0.41 - 8.5 + d * 2.5, -h * 0.42, 1.8, 3);
  }

  // Active deployable rear airbrake wing (extends during boost or braking)
  const wingOffset = boosting || braking ? 3.5 : 0;
  ctx.fillStyle = '#090d16';
  roundedRectPath(ctx, -bw * 0.42, h / 2 - 7 + wingOffset, bw * 0.84, 5.5, 2);
  ctx.fill();

  // Razor-thin continuous rear crimson LED blade
  ctx.fillStyle = braking ? '#ff2a2a' : '#ef4444';
  ctx.fillRect(-bw * 0.4, h / 2 - 3.5, bw * 0.8, 2.5);
  if (braking) drawBrakeGlow(ctx, bw, h);
}

/**
 * 6. Le Mans LMP1 Prototype: tall sculpted fender pods around low center splitter,
 * narrow bubble canopy, #01 dorsal shark fin running straight into split Le Mans rear wing.
 */
function drawLeMansCar(ctx, { w, h, color, accentColor, number, braking }) {
  const bw = w * 1.04;

  // Low recessed front carbon nose & floor
  ctx.fillStyle = '#090d16';
  roundedRectPath(ctx, -bw * 0.48, -h / 2, bw * 0.96, h, 8);
  ctx.fill();

  // Sculpted left & right pontoon wheel-arch pods
  ctx.fillStyle = makeBodyGradient(ctx, bw, color);
  roundedRectPath(ctx, -bw * 0.5, -h / 2 + 1, bw * 0.34, h - 4, 9);
  ctx.fill();
  roundedRectPath(ctx, bw * 0.16, -h / 2 + 1, bw * 0.34, h - 4, 9);
  ctx.fill();

  // Center monocoque fuselage
  roundedRectPath(ctx, -bw * 0.22, -h / 2 + 6, bw * 0.44, h - 10, 6);
  ctx.fill();

  // Bright gold/accent endurance livery slashes on fenders
  ctx.fillStyle = accentColor;
  ctx.fillRect(-bw * 0.46, -h * 0.36, 3.5, h * 0.56);
  ctx.fillRect(bw * 0.46 - 3.5, -h * 0.36, 3.5, h * 0.56);

  // Fender wheel-arch pressure vents
  ctx.fillStyle = '#020617';
  roundedRectPath(ctx, -bw * 0.41, -h * 0.25, 6, 9, 2);
  ctx.fill();
  roundedRectPath(ctx, bw * 0.41 - 6, -h * 0.25, 6, 9, 2);
  ctx.fill();

  // Narrow fighter-jet bubble canopy
  ctx.fillStyle = '#020617';
  roundedRectPath(ctx, -bw * 0.16, -h * 0.24, bw * 0.32, h * 0.34, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
  ctx.beginPath();
  ctx.ellipse(-2, -h * 0.14, 3.2, 7, 0.15, 0, Math.PI * 2);
  ctx.fill();

  // Number on front splitter
  drawRaceNumber(ctx, number || '01', 0, -h * 0.36, 7.5, '#0f172a', accentColor);

  // Long dorsal shark-fin stabilizer
  ctx.fillStyle = accentColor;
  ctx.fillRect(-1.8, h * 0.1, 3.6, h * 0.36);

  // Glowing amber endurance laser headlights
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(-bw * 0.43, -h / 2 + 2.5, 3, 9);
  ctx.fillRect(bw * 0.43 - 3, -h / 2 + 2.5, 3, 9);

  // Massive wide split-plane Le Mans rear wing
  ctx.fillStyle = '#090d16';
  roundedRectPath(ctx, -bw * 0.55, h / 2 - 11, bw * 1.1, 8, 2);
  ctx.fill();
  ctx.fillStyle = accentColor;
  ctx.fillRect(-bw * 0.52, h / 2 - 9, bw * 1.04, 2.5);

  // Twin vertical glowing rear tail fins
  ctx.fillStyle = braking ? '#ff2a2a' : '#ef4444';
  ctx.fillRect(-bw * 0.44, h / 2 - 6, 3.5, 6);
  ctx.fillRect(bw * 0.44 - 3.5, h / 2 - 6, 3.5, 6);
  if (braking) drawBrakeGlow(ctx, bw, h);
}

/**
 * Draw stylized player vehicle centered at (x, y) facing upward (-Y).
 */
export function drawPlayerCar(ctx, {
  x,
  y,
  w,
  h,
  angle = 0,
  color = '#dc2626',
  accentColor = '#38bdf8',
  number = null,
  style = 'ferrari',
  boosting = false,
  braking = false,
  time = 0,
  headlights = true,
}) {
  const isFormula = style === 'f1' || style === 'f1-pro';
  const resolvedColor = color && color !== 'factory' ? color : '#dc2626';

  ctx.save();
  ctx.translate(Math.round(x * 2) / 2, Math.round(y * 2) / 2);
  ctx.rotate(angle);

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  roundedRectPath(
    ctx,
    -w * (isFormula ? 0.42 : 0.5) + 4,
    -h / 2 + 6,
    w * (isFormula ? 0.84 : 1),
    h,
    isFormula ? 8 : 10
  );
  ctx.fill();

  if (headlights) {
    drawHeadlightCones(ctx, w, h, boosting);
  }

  if (boosting) {
    drawBoostFlames(ctx, w, h, time, isFormula);
  }

  if (style === 'f1' || style === 'f1-pro') {
    drawFormulaCar(ctx, { w, h, color: resolvedColor, accentColor, number, braking, time });
  } else if (style === 'lamborghini' || style === 'lamborghini-svj') {
    drawLamborghiniCar(ctx, { w, h, color: resolvedColor, braking });
  } else if (style === 'gt3') {
    drawGt3Car(ctx, { w, h, color: resolvedColor, accentColor, number, braking });
  } else if (style === 'hypercar') {
    drawHypercar(ctx, { w, h, color: resolvedColor, accentColor, boosting, braking });
  } else if (style === 'lemans') {
    drawLeMansCar(ctx, { w, h, color: resolvedColor, accentColor, number, braking });
  } else {
    drawFerrariCar(ctx, { w, h, color: resolvedColor, braking });
  }

  ctx.restore();
}

function drawTrafficMirrors(ctx, w, y, color, span = 5.5) {
  ctx.fillStyle = shadeHex(color, -22);
  roundedRectPath(ctx, -w / 2 - span + 1, y - 3, span, 5.5, 2);
  ctx.fill();
  roundedRectPath(ctx, w / 2 - 1, y - 3, span, 5.5, 2);
  ctx.fill();
}

function drawTrafficGlassCabin(ctx, {
  w,
  color,
  glassTop,
  glassBottom,
  roofTop,
  roofBottom,
  hasSunroof = false,
  pillarColor = null,
}) {
  const glassW = w * 0.74;
  const glassH = glassBottom - glassTop;

  // Outer wraparound glass frame
  ctx.fillStyle = '#070b14';
  roundedRectPath(ctx, -glassW / 2, glassTop, glassW, glassH, 5.5);
  ctx.fill();

  // Sloped front windshield specular reflection
  ctx.fillStyle = 'rgba(186, 230, 253, 0.24)';
  ctx.beginPath();
  ctx.moveTo(-glassW * 0.38, glassTop + 2.5);
  ctx.lineTo(glassW * 0.14, glassTop + 2.5);
  ctx.lineTo(-glassW * 0.08, roofTop - 1.5);
  ctx.lineTo(-glassW * 0.42, roofTop - 1.5);
  ctx.closePath();
  ctx.fill();

  // A, B, and C pillars connecting roof to body shell
  ctx.strokeStyle = pillarColor || shadeHex(color, -8);
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(-glassW * 0.46, glassTop + 2);
  ctx.lineTo(-w * 0.29, roofTop + 1);
  ctx.moveTo(glassW * 0.46, glassTop + 2);
  ctx.lineTo(w * 0.29, roofTop + 1);
  ctx.moveTo(-glassW * 0.46, glassBottom - 2);
  ctx.lineTo(-w * 0.28, roofBottom - 1);
  ctx.moveTo(glassW * 0.46, glassBottom - 2);
  ctx.lineTo(w * 0.28, roofBottom - 1);
  ctx.stroke();

  // Elevated roof panel
  const roofW = w * 0.58;
  ctx.fillStyle = shadeHex(color, 12);
  roundedRectPath(ctx, -roofW / 2, roofTop, roofW, roofBottom - roofTop, 4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  if (hasSunroof) {
    ctx.fillStyle = '#0f172a';
    roundedRectPath(ctx, -roofW * 0.34, roofTop + 4, roofW * 0.68, (roofBottom - roofTop) * 0.38, 2.5);
    ctx.fill();
    ctx.fillStyle = 'rgba(148, 163, 184, 0.22)';
    ctx.fillRect(-roofW * 0.28, roofTop + 5.5, roofW * 0.32, 2);
  }
}

function drawTrafficSemiTruck(ctx, { w, h, color }) {
  const cabTop = -h / 2;
  const cabH = h * 0.27;
  const cabBottom = cabTop + cabH;
  const trailerTop = cabBottom + 4; // Visible hitch gap between tractor and trailer!
  const trailerH = h / 2 - trailerTop;

  // Dual tandem rear tires on trailer + tractor steer/drive wheels
  ctx.fillStyle = '#090d16';
  for (const ty of [cabTop + 6, cabBottom - 12, trailerTop + trailerH * 0.64, trailerTop + trailerH * 0.78]) {
    roundedRectPath(ctx, -w / 2 - 2, ty, 5, 11, 2);
    ctx.fill();
    roundedRectPath(ctx, w / 2 - 3, ty, 5, 11, 2);
    ctx.fill();
  }

  // Fifth-wheel hitch frame connecting cab and trailer
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-w * 0.24, cabBottom - 2, w * 0.48, 8);

  // Heavy tractor cab (painted cab + aerodynamic roof fairing)
  const cabW = w * 0.9;
  // Protruding chrome front bumper
  ctx.fillStyle = '#cbd5e1';
  roundedRectPath(ctx, -cabW * 0.48, cabTop - 2, cabW * 0.96, 5, 2);
  ctx.fill();

  ctx.fillStyle = makeBodyGradient(ctx, cabW, color);
  roundedRectPath(ctx, -cabW / 2, cabTop + 1, cabW, cabH - 1, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Front radiator grille + hood vents
  ctx.fillStyle = '#0f172a';
  roundedRectPath(ctx, -cabW * 0.28, cabTop + 2, cabW * 0.56, 4.5, 1.5);
  ctx.fill();
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(-cabW * 0.22, cabTop + 3.5, cabW * 0.44, 1.2);

  // Wide panoramic split truck windshield + wiper hint
  ctx.fillStyle = '#070b14';
  roundedRectPath(ctx, -cabW * 0.4, cabTop + 8, cabW * 0.8, 10, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(186, 230, 253, 0.28)';
  ctx.fillRect(-cabW * 0.34, cabTop + 9.5, cabW * 0.26, 3);
  ctx.fillRect(cabW * 0.06, cabTop + 9.5, cabW * 0.26, 3);
  // Center windshield divider
  ctx.fillStyle = shadeHex(color, -10);
  ctx.fillRect(-1, cabTop + 8, 2, 10);

  // Extended heavy-duty side towing mirrors on arms
  drawTrafficMirrors(ctx, cabW, cabTop + 12, '#cbd5e1', 6.5);

  // Cab roof fairing + dual vertical chrome exhaust stacks behind cab
  ctx.fillStyle = shadeHex(color, 14);
  roundedRectPath(ctx, -cabW * 0.36, cabTop + 19, cabW * 0.72, cabH - 21, 3);
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.arc(-cabW * 0.44, cabBottom - 3, 2.2, 0, Math.PI * 2);
  ctx.arc(cabW * 0.44, cabBottom - 3, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Metallic box cargo trailer
  const trGrad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  trGrad.addColorStop(0, '#cbd5e1');
  trGrad.addColorStop(0.18, '#f1f5f9');
  trGrad.addColorStop(0.5, '#ffffff');
  trGrad.addColorStop(0.82, '#f1f5f9');
  trGrad.addColorStop(1, '#cbd5e1');

  ctx.fillStyle = trGrad;
  roundedRectPath(ctx, -w / 2, trailerTop, w, trailerH, 3);
  ctx.fill();
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Aluminum outer frame trim & logistics racing stripe
  ctx.fillStyle = color;
  ctx.fillRect(-w * 0.14, trailerTop + 4, w * 0.28, trailerH - 8);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.fillRect(-w * 0.04, trailerTop + 4, w * 0.08, trailerH - 8);

  // Corrugated trailer roof panel ribs
  ctx.strokeStyle = 'rgba(100, 116, 139, 0.42)';
  ctx.lineWidth = 1;
  for (let ry = trailerTop + 12; ry < h / 2 - 8; ry += 12) {
    ctx.beginPath();
    ctx.moveTo(-w / 2 + 3, ry);
    ctx.lineTo(w / 2 - 3, ry);
    ctx.stroke();
  }

  // Rear bumper & cargo door lock bars
  ctx.fillStyle = '#334155';
  ctx.fillRect(-w * 0.45, h / 2 - 3, w * 0.9, 3);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(-w * 0.18, h / 2 - 5, 2, 4);
  ctx.fillRect(w * 0.18 - 2, h / 2 - 5, 2, 4);
}

function drawTrafficPassengerBody(ctx, { w, h, color, variant }) {
  // Base body shell
  ctx.fillStyle = makeBodyGradient(ctx, w, color);
  roundedRectPath(ctx, -w / 2, -h / 2, w, h, variant === 'van' ? 7 : 10);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Front grille & rear bumper valence
  ctx.fillStyle = '#0f172a';
  roundedRectPath(ctx, -w * 0.26, -h / 2 + 0.5, w * 0.52, 3, 1.5);
  ctx.fill();
  ctx.fillRect(-w * 0.34, h / 2 - 2.5, w * 0.68, 2.5);

  if (variant === 'van') {
    // Cab-forward utility van: panoramic front windshield + ribbed cargo roof + AC pod + split rear doors
    drawTrafficMirrors(ctx, w, -h * 0.24, color, 5.5);
    ctx.fillStyle = '#070b14';
    roundedRectPath(ctx, -w * 0.38, -h * 0.36, w * 0.76, h * 0.16, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(186, 230, 253, 0.25)';
    ctx.fillRect(-w * 0.3, -h * 0.34, w * 0.45, 3);

    // Long utility cargo roof with stamped ribs & rooftop AC unit
    ctx.fillStyle = shadeHex(color, 12);
    roundedRectPath(ctx, -w * 0.37, -h * 0.18, w * 0.74, h * 0.6, 4);
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
    ctx.lineWidth = 1;
    for (let ry = -h * 0.08; ry < h * 0.38; ry += 10) {
      ctx.beginPath();
      ctx.moveTo(-w * 0.32, ry);
      ctx.lineTo(w * 0.32, ry);
      ctx.stroke();
    }
    // Roof AC pod
    ctx.fillStyle = '#e2e8f0';
    roundedRectPath(ctx, -6, h * 0.12, 12, 9, 2);
    ctx.fill();
    // Rear double-door vertical seam
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.6)';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.42);
    ctx.lineTo(0, h / 2 - 2);
    ctx.stroke();
    return;
  }

  // Hood shutline & power creases
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.34)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-w * 0.28, -h * 0.43);
  ctx.lineTo(-w * 0.24, -h * 0.26);
  ctx.moveTo(w * 0.28, -h * 0.43);
  ctx.lineTo(w * 0.24, -h * 0.26);
  ctx.stroke();

  if (variant === 'sport') {
    // Front splitter, hood extractor, racing stripes & rear GT wing
    ctx.fillStyle = '#0f172a';
    roundedRectPath(ctx, -w * 0.44, -h / 2 - 1.5, w * 0.88, 4.5, 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.fillRect(-4, -h / 2 + 2, 2.8, h - 5);
    ctx.fillRect(1.2, -h / 2 + 2, 2.8, h - 5);

    drawTrafficMirrors(ctx, w, -h * 0.14, color, 5);
    drawTrafficGlassCabin(ctx, {
      w,
      color,
      glassTop: -h * 0.24,
      glassBottom: h * 0.24,
      roofTop: -h * 0.08,
      roofBottom: h * 0.12,
    });
    // Carbon rear spoiler
    ctx.fillStyle = '#090d16';
    roundedRectPath(ctx, -w * 0.48, h / 2 - 8, w * 0.96, 5, 1.5);
    ctx.fill();
    return;
  }

  if (variant === 'suv') {
    drawTrafficMirrors(ctx, w, -h * 0.18, color, 5.5);
    drawTrafficGlassCabin(ctx, {
      w,
      color,
      glassTop: -h * 0.24,
      glassBottom: h * 0.36,
      roofTop: -h * 0.09,
      roofBottom: h * 0.24,
      hasSunroof: true,
    });
    // Longitudinal SUV roof rack rails & crossbars
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-w * 0.24, -h * 0.08, 2.2, h * 0.31);
    ctx.fillRect(w * 0.24 - 2.2, -h * 0.08, 2.2, h * 0.31);
    ctx.fillRect(-w * 0.24, h * 0.06, w * 0.48, 2);
    ctx.fillRect(-w * 0.24, h * 0.18, w * 0.48, 2);
    return;
  }

  // Sedan & Taxi
  drawTrafficMirrors(ctx, w, -h * 0.16, color, 5);
  drawTrafficGlassCabin(ctx, {
    w,
    color,
    glassTop: -h * 0.24,
    glassBottom: h * 0.26,
    roofTop: -h * 0.09,
    roofBottom: h * 0.14,
    hasSunroof: variant === 'sedan',
  });

  // Door shutline + trunk lid seam
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.32)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-w * 0.46, h * 0.02);
  ctx.lineTo(-w * 0.35, h * 0.02);
  ctx.moveTo(w * 0.35, h * 0.02);
  ctx.lineTo(w * 0.46, h * 0.02);
  ctx.stroke();

  if (variant === 'taxi') {
    // Checkered cab band across trunk & amber TAXI roof beacon
    for (let i = 0; i < 6; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? '#0f172a' : '#f8fafc';
      ctx.fillRect(-w * 0.3 + i * (w * 0.1), h * 0.32, w * 0.1, 3.5);
    }
    ctx.fillStyle = '#fef08a';
    roundedRectPath(ctx, -9, -3, 18, 7, 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-6, -0.5, 12, 2);
  }
}

/**
 * Draw realistic 2D top-down traffic vehicle (sedan, taxi, suv, sport, van, truck).
 */
export function drawTrafficCar(ctx, car, time = 0) {
  const { x, y, w, h, angle = 0, color, variant, braking, blinker } = car;

  ctx.save();
  ctx.translate(Math.round(x * 2) / 2, Math.round(y * 2) / 2);
  ctx.rotate(angle);

  // Drop shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  roundedRectPath(ctx, -w / 2 + 4, -h / 2 + 6, w, h, variant === 'truck' ? 6 : 9);
  ctx.fill();

  // Subtle crisp headlight cone ahead of traffic car
  const headGlow = ctx.createLinearGradient(0, -h / 2, 0, -h / 2 - 42);
  headGlow.addColorStop(0, 'rgba(254, 243, 199, 0.07)');
  headGlow.addColorStop(1, 'rgba(254, 243, 199, 0)');
  ctx.fillStyle = headGlow;
  ctx.beginPath();
  ctx.moveTo(-w * 0.34, -h / 2);
  ctx.lineTo(-w * 0.54, -h / 2 - 42);
  ctx.lineTo(w * 0.54, -h / 2 - 42);
  ctx.lineTo(w * 0.34, -h / 2);
  ctx.closePath();
  ctx.fill();

  if (variant === 'truck') {
    drawTrafficSemiTruck(ctx, { w, h, color });
  } else {
    drawTuckedWheels(ctx, w, h, 0.5, 0.5);
    drawTrafficPassengerBody(ctx, { w, h, color, variant });
  }

  // Headlight housings
  ctx.fillStyle = '#fef9c3';
  roundedRectPath(ctx, -w * 0.36, -h / 2 + 1.5, 7.5, 3.8, 1.2);
  ctx.fill();
  roundedRectPath(ctx, w * 0.36 - 7.5, -h / 2 + 1.5, 7.5, 3.8, 1.2);
  ctx.fill();

  // Taillight housings & brake glow
  ctx.fillStyle = braking ? '#ff2e2e' : '#dc2626';
  roundedRectPath(ctx, -w * 0.38, h / 2 - 4.2, 8.5, 3.2, 1.2);
  ctx.fill();
  roundedRectPath(ctx, w * 0.38 - 8.5, h / 2 - 4.2, 8.5, 3.2, 1.2);
  ctx.fill();
  if (braking) {
    drawBrakeGlow(ctx, w, h);
  }

  // Lane-change turn signal blinker
  if (blinker && Math.sin(time * 16) > 0) {
    ctx.fillStyle = '#fbbf24';
    const bx = blinker < 0 ? -w / 2 - 1 : w / 2 - 4;
    ctx.beginPath();
    ctx.arc(bx + 2.5, -h / 2 + 6, 3.8, 0, Math.PI * 2);
    ctx.arc(bx + 2.5, h / 2 - 6, 3.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
