import { soundFX } from "./audio.js";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// HUD elements
const scoreEl = document.getElementById("scoreValue");
const waveEl = document.getElementById("waveValue");
const comboEl = document.getElementById("comboValue");
const hpFillEl = document.getElementById("hpFill");
const muteBtn = document.getElementById("muteBtn");

// Overlays & buttons
const startOverlay = document.getElementById("startOverlay");
const pauseOverlay = document.getElementById("pauseOverlay");
const gameOverOverlay = document.getElementById("gameOverOverlay");
const finalScoreEl = document.getElementById("finalScoreValue");
const bestScoreEl = document.getElementById("bestScoreValue");

const startBtn = document.getElementById("startBtn");
const resumeBtn = document.getElementById("resumeBtn");
const restartBtn = document.getElementById("restartBtn");

const CENTER_X = canvas.width / 2;
const CENTER_Y = canvas.height / 2;
const CORE_RADIUS = 26;
const SHIELD_RADIUS = 72;
const SHIELD_ARC_SPAN = Math.PI * 0.42; // ~75 degrees
const SHIELD_THICKNESS = 10;
const BEST_SCORE_KEY = "sound_shield_best_score";

const STATES = {
  MENU: "MENU",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  GAME_OVER: "GAME_OVER",
};

let gameState = STATES.MENU;
let score = 0;
let bestScore = Number(localStorage.getItem(BEST_SCORE_KEY) || 0);
let wave = 1;
let combo = 1;
let hp = 100;
let shieldAngle = -Math.PI / 2;
let shieldFlash = 0;
let corePulse = 0;
let spawnTimer = 0;
let elapsedWaveTime = 0;
let lastTime = 0;

const keys = {
  left: false,
  right: false,
};

let waves = [];
let particles = [];
let ripples = [];

function normalizeAngle(angle) {
  while (angle <= -Math.PI) angle += Math.PI * 2;
  while (angle > Math.PI) angle -= Math.PI * 2;
  return angle;
}

function resetGame() {
  score = 0;
  wave = 1;
  combo = 1;
  hp = 100;
  shieldAngle = -Math.PI / 2;
  shieldFlash = 0;
  corePulse = 0;
  spawnTimer = 0.6;
  elapsedWaveTime = 0;
  waves = [];
  particles = [];
  ripples = [];
  updateHUD();
}

function updateHUD() {
  scoreEl.textContent = score;
  waveEl.textContent = wave;
  comboEl.textContent = `x${combo}`;
  hpFillEl.style.width = `${Math.max(0, hp)}%`;

  if (hp > 50) {
    hpFillEl.style.background = "linear-gradient(90deg, #22d3ee, #38bdf8)";
  } else if (hp > 25) {
    hpFillEl.style.background = "linear-gradient(90deg, #f59e0b, #fbbf24)";
  } else {
    hpFillEl.style.background = "linear-gradient(90deg, #ef4444, #f87171)";
  }
}

function setOverlay(state) {
  startOverlay.classList.toggle("active", state === STATES.MENU);
  pauseOverlay.classList.toggle("active", state === STATES.PAUSED);
  gameOverOverlay.classList.toggle("active", state === STATES.GAME_OVER);
}

function startGame() {
  soundFX.ensureContext();
  resetGame();
  gameState = STATES.PLAYING;
  setOverlay(gameState);
}

function togglePause() {
  if (gameState === STATES.PLAYING) {
    gameState = STATES.PAUSED;
    setOverlay(gameState);
  } else if (gameState === STATES.PAUSED) {
    gameState = STATES.PLAYING;
    setOverlay(gameState);
    lastTime = performance.now();
  }
}

function endGame() {
  gameState = STATES.GAME_OVER;
  if (score > bestScore) {
    bestScore = score;
    localStorage.setItem(BEST_SCORE_KEY, String(bestScore));
  }
  finalScoreEl.textContent = score;
  bestScoreEl.textContent = bestScore;
  setOverlay(gameState);
}

function spawnSoundWave() {
  const angle = Math.random() * Math.PI * 2;
  const spawnDist = Math.hypot(CENTER_X, CENTER_Y) + 24;
  const isFast = wave >= 2 && Math.random() < 0.25;
  const baseSpeed = 125 + wave * 18;
  const speed = isFast ? baseSpeed * 1.4 : baseSpeed;

  waves.push({
    x: CENTER_X + Math.cos(angle) * spawnDist,
    y: CENTER_Y + Math.sin(angle) * spawnDist,
    angle: angle + Math.PI, // moving inward toward center
    speed,
    radius: isFast ? 7 : 10,
    color: isFast ? "#f472b6" : "#38bdf8",
    damage: isFast ? 15 : 20,
    points: isFast ? 25 : 10,
  });
}

function spawnParticles(x, y, color, count = 10) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 50 + Math.random() * 140;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.35 + Math.random() * 0.25,
      maxLife: 0.6,
      radius: 2 + Math.random() * 2.5,
      color,
    });
  }
}

function spawnRipple(x, y, color) {
  ripples.push({
    x,
    y,
    radius: 8,
    maxRadius: 46,
    alpha: 0.85,
    color,
  });
}

function update(dt) {
  if (gameState !== STATES.PLAYING) return;

  // Keyboard rotation
  const rotateSpeed = 4.2;
  if (keys.left) shieldAngle -= rotateSpeed * dt;
  if (keys.right) shieldAngle += rotateSpeed * dt;
  shieldAngle = normalizeAngle(shieldAngle);

  // Decay visual effects
  shieldFlash = Math.max(0, shieldFlash - dt * 4);
  corePulse = Math.max(0, corePulse - dt * 3);

  // Wave progression every 15 seconds
  elapsedWaveTime += dt;
  if (elapsedWaveTime >= 15) {
    elapsedWaveTime = 0;
    wave += 1;
    soundFX.playWaveUp();
    spawnRipple(CENTER_X, CENTER_Y, "#a855f7");
    updateHUD();
  }

  // Spawn incoming sound waves
  spawnTimer -= dt;
  if (spawnTimer <= 0) {
    spawnSoundWave();
    const minInterval = 0.32;
    const interval = Math.max(minInterval, 1.25 - wave * 0.1);
    spawnTimer = interval * (0.8 + Math.random() * 0.4);
  }

  // Update incoming waves
  for (let i = waves.length - 1; i >= 0; i--) {
    const w = waves[i];
    w.x += Math.cos(w.angle) * w.speed * dt;
    w.y += Math.sin(w.angle) * w.speed * dt;

    const dx = w.x - CENTER_X;
    const dy = w.y - CENTER_Y;
    const dist = Math.hypot(dx, dy);

    // Check shield collision
    if (dist <= SHIELD_RADIUS + w.radius && dist >= SHIELD_RADIUS - SHIELD_THICKNESS - w.radius) {
      const waveAngleFromCenter = Math.atan2(dy, dx);
      const diff = Math.abs(normalizeAngle(waveAngleFromCenter - shieldAngle));
      if (diff <= SHIELD_ARC_SPAN / 2 + 0.08) {
        score += w.points * combo;
        combo = Math.min(combo + 1, 10);
        shieldFlash = 1;
        soundFX.playBlock(combo);
        spawnParticles(w.x, w.y, w.color, 12);
        spawnRipple(w.x, w.y, w.color);
        waves.splice(i, 1);
        updateHUD();
        continue;
      }
    }

    // Check core collision
    if (dist <= CORE_RADIUS + w.radius) {
      hp -= w.damage;
      combo = 1;
      corePulse = 1;
      soundFX.playHit();
      spawnParticles(CENTER_X, CENTER_Y, "#ef4444", 16);
      spawnRipple(CENTER_X, CENTER_Y, "#ef4444");
      waves.splice(i, 1);
      updateHUD();

      if (hp <= 0) {
        endGame();
        return;
      }
    }
  }

  // Update particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }

  // Update ripples
  for (let i = ripples.length - 1; i >= 0; i--) {
    const r = ripples[i];
    r.radius += 120 * dt;
    r.alpha -= 2.0 * dt;
    if (r.alpha <= 0 || r.radius >= r.maxRadius) ripples.splice(i, 1);
  }
}

function drawGrid() {
  ctx.save();
  ctx.strokeStyle = "rgba(56, 189, 248, 0.06)";
  ctx.lineWidth = 1;

  for (let r = 80; r <= 400; r += 80) {
    ctx.beginPath();
    ctx.arc(CENTER_X, CENTER_Y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCore() {
  ctx.save();
  const pulseRadius = CORE_RADIUS + corePulse * 8;

  // Outer glow
  const grad = ctx.createRadialGradient(
    CENTER_X,
    CENTER_Y,
    4,
    CENTER_X,
    CENTER_Y,
    pulseRadius * 1.8
  );
  grad.addColorStop(0, corePulse > 0 ? "rgba(239, 68, 68, 0.9)" : "rgba(56, 189, 248, 0.85)");
  grad.addColorStop(1, "rgba(56, 189, 248, 0)");

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(CENTER_X, CENTER_Y, pulseRadius * 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Core body
  ctx.fillStyle = corePulse > 0 ? "#ef4444" : "#0ea5e9";
  ctx.beginPath();
  ctx.arc(CENTER_X, CENTER_Y, pulseRadius, 0, Math.PI * 2);
  ctx.fill();

  // Inner speaker ring
  ctx.strokeStyle = "#e0f2fe";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(CENTER_X, CENTER_Y, pulseRadius * 0.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawShield() {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineWidth = SHIELD_THICKNESS;
  ctx.strokeStyle = shieldFlash > 0 ? "#f8fafc" : "#22d3ee";
  ctx.shadowColor = "#38bdf8";
  ctx.shadowBlur = 14 + shieldFlash * 12;

  ctx.beginPath();
  ctx.arc(
    CENTER_X,
    CENTER_Y,
    SHIELD_RADIUS,
    shieldAngle - SHIELD_ARC_SPAN / 2,
    shieldAngle + SHIELD_ARC_SPAN / 2
  );
  ctx.stroke();
  ctx.restore();
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  drawGrid();
  drawCore();
  drawShield();

  // Draw incoming sound waves
  for (const w of waves) {
    ctx.save();
    ctx.fillStyle = w.color;
    ctx.shadowColor = w.color;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(w.x, w.y, w.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Draw ripples
  for (const r of ripples) {
    ctx.save();
    ctx.strokeStyle = r.color;
    ctx.globalAlpha = Math.max(0, r.alpha);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Draw particles
  for (const p of particles) {
    ctx.save();
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function loop(timestamp) {
  const dt = Math.min(0.05, (timestamp - lastTime) / 1000 || 0);
  lastTime = timestamp;

  update(dt);
  draw();
  requestAnimationFrame(loop);
}

// Pointer aiming
function aimAtPointer(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const x = (clientX - rect.left) * scaleX;
  const y = (clientY - rect.top) * scaleY;
  shieldAngle = Math.atan2(y - CENTER_Y, x - CENTER_X);
}

canvas.addEventListener("mousemove", (e) => {
  if (gameState === STATES.PLAYING) {
    aimAtPointer(e.clientX, e.clientY);
  }
});

canvas.addEventListener(
  "touchmove",
  (e) => {
    if (gameState === STATES.PLAYING && e.touches.length > 0) {
      e.preventDefault();
      aimAtPointer(e.touches[0].clientX, e.touches[0].clientY);
    }
  },
  { passive: false }
);

// Keyboard controls
window.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = true;
  if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = true;

  if (e.key === "p" || e.key === "P" || e.key === "Escape") {
    if (gameState === STATES.PLAYING || gameState === STATES.PAUSED) {
      togglePause();
    }
  }

  if (e.key === " " && (gameState === STATES.MENU || gameState === STATES.GAME_OVER)) {
    e.preventDefault();
    startGame();
  }
});

window.addEventListener("keyup", (e) => {
  if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = false;
  if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = false;
});

// UI Buttons
startBtn.addEventListener("click", startGame);
resumeBtn.addEventListener("click", togglePause);
restartBtn.addEventListener("click", startGame);

muteBtn.addEventListener("click", () => {
  const muted = soundFX.toggleMute();
  muteBtn.textContent = muted ? "🔇" : "🔊";
});

// Initialize
bestScoreEl.textContent = bestScore;
setOverlay(STATES.MENU);
requestAnimationFrame((t) => {
  lastTime = t;
  loop(t);
});
