import { soundFX } from "./audio.js";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// HUD elements
const scoreEl = document.getElementById("scoreValue");
const waveEl = document.getElementById("waveValue");
const accuracyEl = document.getElementById("accuracyValue");
const comboEl = document.getElementById("comboValue");
const timerEl = document.getElementById("timerValue");
const hpFillEl = document.getElementById("hpFill");
const muteBtn = document.getElementById("muteBtn");

// Overlays & buttons
const startOverlay = document.getElementById("startOverlay");
const instructionsOverlay = document.getElementById("instructionsOverlay");
const pauseOverlay = document.getElementById("pauseOverlay");
const victoryOverlay = document.getElementById("victoryOverlay");
const gameOverOverlay = document.getElementById("gameOverOverlay");
const victoryScoreEl = document.getElementById("victoryScoreValue");
const victoryAccuracyEl = document.getElementById("victoryAccuracyValue");
const finalScoreEl = document.getElementById("finalScoreValue");
const bestScoreEl = document.getElementById("bestScoreValue");

const nextLevelBtn = document.getElementById("nextLevelBtn");
const victoryMenuBtn = document.getElementById("victoryMenuBtn");

const startBtn = document.getElementById("startBtn");
const startLevel2Btn = document.getElementById("startLevel2Btn");
const instructionsBtn = document.getElementById("instructionsBtn");
const backToMenuBtn = document.getElementById("backToMenuBtn");
const menuMuteBtn = document.getElementById("menuMuteBtn");
const volumeSlider = document.getElementById("volumeSlider");
const resumeBtn = document.getElementById("resumeBtn");
const pauseRestartBtn = document.getElementById("pauseRestartBtn");
const restartBtn = document.getElementById("restartBtn");
const gameOverMenuBtn = document.getElementById("gameOverMenuBtn");

const CENTER_X = canvas.width / 2;
const CENTER_Y = canvas.height / 2;
const PLAYER_X = canvas.width / 2;
const PLAYER_Y = canvas.height - 76;
const CORE_RADIUS = 24;
const SHIELD_RADIUS = 64;
const SHIELD_ARC_SPAN = Math.PI * 0.46; // ~83 degrees
const SHIELD_THICKNESS = 10;
const BEST_SCORE_KEY = "sound_shield_best_score";
const LEVEL2_UNLOCKED_KEY = "sound_shield_level2_unlocked";
const GAME_DURATION = 60;

const STATES = {
  MENU: "MENU",
  INSTRUCTIONS: "INSTRUCTIONS",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  VICTORY: "VICTORY",
  GAME_OVER: "GAME_OVER",
};

let gameState = STATES.MENU;
let score = 0;
let bestScore = Number(localStorage.getItem(BEST_SCORE_KEY) || 0);
let level2Unlocked = localStorage.getItem(LEVEL2_UNLOCKED_KEY) === "true";
let wave = 1;
let combo = 1;
let hp = 100;
let accuracySum = 0;
let accuracyCount = 0;
let shieldAngle = -Math.PI / 2;
let prevShieldAngle = -Math.PI / 2;
let shieldActiveTimer = 0;
const SHIELD_ACTIVE_DURATION = 0.42;
let shieldFlash = 0;
let shieldBlockAnim = 0;
let corePulse = 0;
let playerBob = 0;
let elapsedWaveTime = 0;
let remainingTime = GAME_DURATION;
let lastTime = 0;
let level1Step = 1; // 1 = timing only, 2 = aim + timing, 0 = complete
let level1Blocks = 0;

// Rhythm / Beat state
let bpm = 116;
let beatTimer = 0;
let beatCount = 0;
let beatPulse = 0;
let bgRotation = 0;

const keys = {
  left: false,
  right: false,
};

let waves = [];
let staticObstacles = [];
let particles = [];
let ripples = [];
let floatingTexts = [];
let stars = [];

function initStaticObstacles() {
  staticObstacles = [
    {
      baseX: CENTER_X - 185,
      x: CENTER_X - 185,
      y: CENTER_Y - 35,
      radius: 22,
      range: 55,
      speed: 1.6,
      phase: 0,
      color: "#f59e0b",
    },
    {
      baseX: CENTER_X + 185,
      x: CENTER_X + 185,
      y: CENTER_Y - 35,
      radius: 22,
      range: 55,
      speed: 1.6,
      phase: Math.PI,
      color: "#f59e0b",
    },
  ];
}

function initStars() {
  stars = [];
  for (let i = 0; i < 65; i++) {
    const angle = Math.random() * Math.PI * 2;
    const dist = 35 + Math.random() * 440;
    stars.push({
      angle,
      dist,
      speed: 12 + Math.random() * 28,
      size: 1 + Math.random() * 1.8,
      alpha: 0.2 + Math.random() * 0.6,
      hue: Math.random() < 0.5 ? 195 : 275,
    });
  }
}

function normalizeAngle(angle) {
  while (angle <= -Math.PI) angle += Math.PI * 2;
  while (angle > Math.PI) angle -= Math.PI * 2;
  return angle;
}

function resetGame(startWave = 1) {
  score = 0;
  wave = startWave;
  combo = 1;
  hp = 100;
  accuracySum = 0;
  accuracyCount = 0;
  shieldAngle = -Math.PI / 2;
  prevShieldAngle = -Math.PI / 2;
  shieldActiveTimer = 0;
  shieldFlash = 0;
  shieldBlockAnim = 0;
  corePulse = 0;
  playerBob = 0;
  bpm = Math.min(160, 100 + (wave - 1) * 8);
  beatTimer = 0;
  beatCount = 0;
  beatPulse = 0;
  elapsedWaveTime = 0;
  remainingTime = GAME_DURATION;
  level1Step = wave === 1 ? 1 : 0;
  level1Blocks = 0;
  waves = [];
  initStaticObstacles();
  particles = [];
  ripples = [];
  floatingTexts = [];
  updateHUD();
}

function updateHUD() {
  scoreEl.textContent = score;
  waveEl.textContent = wave;
  const accuracyPct = accuracyCount === 0 ? 100 : Math.round(accuracySum / accuracyCount);
  accuracyEl.textContent = `${accuracyPct}%`;
  comboEl.textContent = `x${combo}`;
  const secs = Math.max(0, Math.ceil(remainingTime));
  timerEl.textContent = `${secs}s`;
  timerEl.style.color = secs <= 10 ? "#f87171" : "#38bdf8";
  hpFillEl.style.width = `${Math.max(0, hp)}%`;

  if (hp > 50) {
    hpFillEl.style.background = "linear-gradient(90deg, #22d3ee, #38bdf8)";
  } else if (hp > 25) {
    hpFillEl.style.background = "linear-gradient(90deg, #f59e0b, #fbbf24)";
  } else {
    hpFillEl.style.background = "linear-gradient(90deg, #ef4444, #f87171)";
  }
}

function spawnFloatingText(x, y, text, color) {
  floatingTexts.push({
    x,
    y,
    text,
    color,
    life: 0.75,
    maxLife: 0.75,
  });
}

function activateShield() {
  if (gameState !== STATES.PLAYING) return;
  shieldActiveTimer = SHIELD_ACTIVE_DURATION;
  shieldFlash = 0.65;

  // Penalize incorrect timing if no attack is within the near-shield window
  const hasNearbyAttack = waves.some((w) => {
    const dist = Math.hypot(w.x - PLAYER_X, w.y - PLAYER_Y);
    const eta = (dist - SHIELD_RADIUS) / w.speed;
    return eta >= -0.1 && eta <= SHIELD_ACTIVE_DURATION + 0.18;
  });

  if (!hasNearbyAttack && waves.length > 0) {
    combo = 1;
    score = Math.max(0, score - 5);
    accuracySum += 0;
    accuracyCount += 1;
    spawnFloatingText(PLAYER_X, PLAYER_Y - SHIELD_RADIUS - 14, "TOO EARLY! -5", "#f87171");
    updateHUD();
  }
}

function setOverlay(state) {
  startOverlay.classList.toggle("active", state === STATES.MENU);
  instructionsOverlay.classList.toggle("active", state === STATES.INSTRUCTIONS);
  pauseOverlay.classList.toggle("active", state === STATES.PAUSED);
  victoryOverlay.classList.toggle("active", state === STATES.VICTORY);
  gameOverOverlay.classList.toggle("active", state === STATES.GAME_OVER);
}

function startGame(startWave = 1) {
  soundFX.ensureContext();
  resetGame(startWave);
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

function winLevel() {
  gameState = STATES.VICTORY;
  if (score > bestScore) {
    bestScore = score;
    localStorage.setItem(BEST_SCORE_KEY, String(bestScore));
  }
  if (wave === 1 && !level2Unlocked) {
    level2Unlocked = true;
    localStorage.setItem(LEVEL2_UNLOCKED_KEY, "true");
    startLevel2Btn.style.display = "inline-block";
  }
  const accuracyPct = accuracyCount === 0 ? 100 : Math.round(accuracySum / accuracyCount);
  victoryScoreEl.textContent = score;
  victoryAccuracyEl.textContent = `${accuracyPct}%`;
  soundFX.playWaveUp();
  setOverlay(gameState);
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

function spawnSimultaneousPair() {
  const baseAngle = -Math.PI / 2 + (Math.random() * 0.6 - 0.3);
  const spread = 0.55 + Math.random() * 0.35;
  const angles = [baseAngle - spread, baseAngle + spread];
  const spawnDist = 540;
  const speed = (120 + wave * 16) * 1.05;

  angles.forEach((angle) => {
    const sx = PLAYER_X + Math.cos(angle) * spawnDist;
    const sy = PLAYER_Y + Math.sin(angle) * spawnDist;
    const moveAngle = Math.atan2(PLAYER_Y - sy, PLAYER_X - sx);
    waves.push({
      type: "fast",
      x: sx,
      y: sy,
      angle: moveAngle,
      speed,
      radius: 9,
      phase: 0,
      color: "#f472b6",
      damage: 15,
      points: 30,
    });
  });
}

function spawnSoundWave(isAccentBeat = false) {
  // Level 1 Two-Step Tutorial angles:
  // Step 1: straight down from top-center (-PI/2) to teach shield timing
  // Step 2: gentle left/right angles to teach aiming + timing
  let angle;
  if (wave === 1 && level1Step === 1) {
    angle = -Math.PI / 2;
  } else if (wave === 1 && level1Step === 2) {
    angle = -Math.PI / 2 + (Math.random() < 0.5 ? -0.45 : 0.45);
  } else {
    angle = -Math.PI + Math.random() * Math.PI; // -PI to 0 (upper hemisphere)
  }
  const spawnDist = 520 + Math.random() * 60;
  const sx = PLAYER_X + Math.cos(angle) * spawnDist;
  const sy = PLAYER_Y + Math.sin(angle) * spawnDist;
  const moveAngle = Math.atan2(PLAYER_Y - sy, PLAYER_X - sx);
  const baseSpeed =
    wave === 1 ? (level1Step === 1 ? 95 : 110) : 120 + wave * 16;

  // Determine entity type: standard wave, fast syncopated wave, or heavy geometric obstacle
  const roll = Math.random();
  let type = "wave";
  if (wave >= 2 && roll < 0.22) {
    type = "obstacle";
  } else if (isAccentBeat || roll < 0.45) {
    type = "fast";
  }

  if (type === "obstacle") {
    waves.push({
      type: "obstacle",
      x: sx,
      y: sy,
      angle: moveAngle,
      speed: baseSpeed * 0.78,
      radius: 14,
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() < 0.5 ? -1 : 1) * 2.6,
      phase: Math.random() * Math.PI * 2,
      color: "#f59e0b",
      damage: 25,
      points: 35,
    });
  } else if (type === "fast") {
    waves.push({
      type: "fast",
      x: sx,
      y: sy,
      angle: moveAngle,
      speed: baseSpeed * 1.38,
      radius: 9,
      phase: Math.random() * Math.PI * 2,
      color: "#f472b6",
      damage: 15,
      points: 25,
    });
  } else {
    waves.push({
      type: "wave",
      x: sx,
      y: sy,
      angle: moveAngle,
      speed: baseSpeed,
      radius: 11,
      phase: Math.random() * Math.PI * 2,
      color: "#38bdf8",
      damage: 20,
      points: 10,
    });
  }
}

function spawnParticles(x, y, color, count = 10) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 50 + Math.random() * 150;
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

function spawnRipple(x, y, color, maxRadius = 48) {
  ripples.push({
    x,
    y,
    radius: 8,
    maxRadius,
    alpha: 0.85,
    color,
  });
}

function updateBackground(dt) {
  bgRotation += dt * 0.12;
  beatPulse = Math.max(0, beatPulse - dt * 3.2);

  for (const s of stars) {
    s.dist += s.speed * (1 + beatPulse * 0.8) * dt;
    if (s.dist > 500) {
      s.dist = 28;
      s.angle = Math.random() * Math.PI * 2;
    }
  }
}

function checkCollisions(w, index) {
  const dx = w.x - PLAYER_X;
  const dy = w.y - PLAYER_Y;
  const dist = Math.hypot(dx, dy);

  // 1. Active shield collision (radial + angular arc check)
  if (
    shieldActiveTimer > 0 &&
    dist <= SHIELD_RADIUS + w.radius &&
    dist >= SHIELD_RADIUS - SHIELD_THICKNESS - w.radius
  ) {
    const waveAngleFromPlayer = Math.atan2(dy, dx);
    const angleDiff = Math.abs(normalizeAngle(waveAngleFromPlayer - shieldAngle));
    if (angleDiff <= SHIELD_ARC_SPAN / 2 + 0.08) {
      const shieldElapsed = SHIELD_ACTIVE_DURATION - shieldActiveTimer;
      let mult = 1;
      let label = "GOOD";
      let labelColor = "#38bdf8";

      if (shieldElapsed <= 0.16) {
        mult = 2;
        label = "PERFECT!";
        labelColor = "#fde047";
        accuracySum += 100;
      } else if (shieldElapsed > 0.32) {
        mult = 0.5;
        label = "LATE";
        labelColor = "#94a3b8";
        accuracySum += 40;
      } else {
        accuracySum += 75;
      }
      accuracyCount += 1;

      const gained = Math.max(1, Math.round(w.points * combo * mult));
      score += gained;
      combo = Math.min(combo + 1, 10);
      spawnFloatingText(w.x, w.y - 12, `${label} +${gained}`, labelColor);
      if (wave === 1 && level1Step > 0) {
        level1Blocks += 1;
        if (level1Step === 1 && level1Blocks >= 2) {
          level1Step = 2;
        } else if (level1Step === 2 && level1Blocks >= 5) {
          level1Step = 0;
        }
      }
      shieldFlash = 1;
      shieldBlockAnim = 1;
      soundFX.playBlock(combo);
      spawnParticles(w.x, w.y, w.color, w.type === "obstacle" ? 18 : 12);
      spawnRipple(w.x, w.y, w.color, 52);
      waves.splice(index, 1);
      updateHUD();
      return true;
    }
  }

  // 2. Player character collision
  if (dist <= CORE_RADIUS + w.radius) {
    hp -= w.damage;
    combo = 1;
    accuracySum += 0;
    accuracyCount += 1;
    corePulse = 1;
    soundFX.playHit();
    spawnParticles(PLAYER_X, PLAYER_Y, "#ef4444", 18);
    spawnRipple(PLAYER_X, PLAYER_Y, "#ef4444", 70);
    waves.splice(index, 1);
    updateHUD();

    if (hp <= 0) {
      endGame();
    }
    return true;
  }

  return false;
}

function update(dt) {
  updateBackground(dt);
  playerBob += dt * 3.5;

  if (gameState !== STATES.PLAYING) return;

  // Keyboard rotation
  prevShieldAngle = shieldAngle;
  const rotateSpeed = 4.4;
  if (keys.left) shieldAngle -= rotateSpeed * dt;
  if (keys.right) shieldAngle += rotateSpeed * dt;
  shieldAngle = normalizeAngle(shieldAngle);

  // Decay visual effects & shield active timer
  shieldActiveTimer = Math.max(0, shieldActiveTimer - dt);
  shieldFlash = Math.max(0, shieldFlash - dt * 4);
  shieldBlockAnim = Math.max(0, shieldBlockAnim - dt * 3.2);
  corePulse = Math.max(0, corePulse - dt * 3);

  // Countdown timer
  remainingTime = Math.max(0, remainingTime - dt);
  updateHUD();
  if (remainingTime <= 0) {
    winLevel();
    return;
  }

  // Wave progression every 15 seconds
  elapsedWaveTime += dt;
  if (elapsedWaveTime >= 15) {
    elapsedWaveTime = 0;
    wave += 1;
    if (wave === 2 && !level2Unlocked) {
      level2Unlocked = true;
      localStorage.setItem(LEVEL2_UNLOCKED_KEY, "true");
      startLevel2Btn.style.display = "inline-block";
      spawnFloatingText(PLAYER_X, PLAYER_Y - SHIELD_RADIUS - 28, "LEVEL 2 UNLOCKED!", "#a855f7");
    }
    bpm = Math.min(160, 100 + (wave - 1) * 8);
    soundFX.playWaveUp();
    spawnRipple(CENTER_X, CENTER_Y, "#a855f7", 110);
    updateHUD();
  }

  // Rhythm beat clock
  const beatInterval = 60 / bpm;
  beatTimer += dt;
  if (beatTimer >= beatInterval) {
    beatTimer -= beatInterval;
    beatCount += 1;
    beatPulse = 1;

    const isAccent = beatCount % 4 === 0;
    soundFX.playBeat(isAccent);
    spawnRipple(CENTER_X, CENTER_Y, isAccent ? "rgba(168, 85, 247, 0.55)" : "rgba(56, 189, 248, 0.35)", 95);

    // Rhythm-based spawn intervals:
    // Wave 1: beats 1 & 3; Wave 2: beats 1, 3, 4 (with syncopated double-attack on beat 4); Wave 3+: every beat
    const beatInBar = beatCount % 4;
    const shouldSpawn =
      wave >= 3 ||
      (wave === 2 && (beatInBar === 0 || beatInBar === 2 || beatInBar === 3)) ||
      (wave === 1 && (beatInBar === 0 || beatInBar === 2));

    if (shouldSpawn) {
      // Level 2+ synchronized dual-target attack on accented beat 4
      if (wave >= 2 && beatInBar === 3) {
        spawnSimultaneousPair();
      } else {
        spawnSoundWave(isAccent);
      }
    }
  }

  // Dynamic patrol obstacles in Wave 2+
  if (wave >= 2) {
    for (const obs of staticObstacles) {
      obs.phase += obs.speed * dt;
      obs.x = obs.baseX + Math.sin(obs.phase) * obs.range;
    }
  }

  // Update incoming waves & obstacles
  for (let i = waves.length - 1; i >= 0; i--) {
    const w = waves[i];
    w.x += Math.cos(w.angle) * w.speed * dt;
    w.y += Math.sin(w.angle) * w.speed * dt;
    w.phase += dt * 10;
    if (w.type === "obstacle") {
      w.rotation += w.rotSpeed * dt;
    }

    // Deflect waves off static obstacles
    for (const obs of staticObstacles) {
      const odx = w.x - obs.x;
      const ody = w.y - obs.y;
      const odist = Math.hypot(odx, ody);
      if (odist < obs.radius + w.radius) {
        const pushAngle = Math.atan2(ody, odx);
        w.x = obs.x + Math.cos(pushAngle) * (obs.radius + w.radius + 1);
        w.y = obs.y + Math.sin(pushAngle) * (obs.radius + w.radius + 1);
        w.angle = Math.atan2(PLAYER_Y - w.y, PLAYER_X - w.x);
        spawnParticles(w.x, w.y, obs.color, 5);
      }
    }

    if (checkCollisions(w, i) && gameState !== STATES.PLAYING) {
      return;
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
    r.radius += 130 * dt;
    r.alpha -= 1.8 * dt;
    if (r.alpha <= 0 || r.radius >= r.maxRadius) ripples.splice(i, 1);
  }

  // Update floating timing feedback text
  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    const ft = floatingTexts[i];
    ft.y -= 36 * dt;
    ft.life -= dt;
    if (ft.life <= 0) floatingTexts.splice(i, 1);
  }
}

function drawBackground() {
  // Deep futuristic radial backdrop
  const bgGrad = ctx.createRadialGradient(CENTER_X, CENTER_Y, 20, CENTER_X, CENTER_Y, 460);
  bgGrad.addColorStop(0, `rgba(30, 58, 138, ${0.22 + beatPulse * 0.12})`);
  bgGrad.addColorStop(0.5, "rgba(15, 23, 42, 0.35)");
  bgGrad.addColorStop(1, "rgba(6, 9, 19, 0.95)");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Drifting neon starfield
  for (const s of stars) {
    const x = CENTER_X + Math.cos(s.angle) * s.dist;
    const y = CENTER_Y + Math.sin(s.angle) * s.dist;
    ctx.fillStyle = `hsla(${s.hue}, 90%, 70%, ${s.alpha})`;
    ctx.beginPath();
    ctx.arc(x, y, s.size, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rotating cyber-spokes
  ctx.save();
  ctx.translate(CENTER_X, CENTER_Y);
  ctx.rotate(bgRotation);
  ctx.strokeStyle = `rgba(56, 189, 248, ${0.05 + beatPulse * 0.04})`;
  ctx.lineWidth = 1;
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 40, Math.sin(a) * 40);
    ctx.lineTo(Math.cos(a) * 440, Math.sin(a) * 440);
    ctx.stroke();
  }
  ctx.restore();

  // Beat-synced concentric equalizer rings
  ctx.save();
  for (let r = 80; r <= 400; r += 80) {
    const pulseOffset = beatPulse * 4;
    ctx.strokeStyle =
      r === 160 || r === 320
        ? `rgba(168, 85, 247, ${0.08 + beatPulse * 0.08})`
        : `rgba(56, 189, 248, ${0.07 + beatPulse * 0.07})`;
    ctx.lineWidth = 1 + beatPulse * 0.6;
    ctx.beginPath();
    ctx.arc(CENTER_X, CENTER_Y, r + pulseOffset, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Level 1 two-step tutorial banner & Level 2 announcement
  if (wave === 1 && level1Step > 0) {
    const msg =
      level1Step === 1
        ? "LEVEL 1 — STEP 1: PRESS SPACE OR TAP WHEN THE RING REACHES YOUR SHIELD"
        : "LEVEL 1 — STEP 2: AIM WITH MOUSE / ARROWS & BLOCK ON THE BEAT";
    ctx.fillStyle = "rgba(15, 23, 42, 0.8)";
    ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(CENTER_X - 280, 18, 560, 30, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#e0f2fe";
    ctx.font = "600 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(msg, CENTER_X, 37);
  } else if (wave === 2 && elapsedWaveTime < 4.5) {
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.strokeStyle = "rgba(168, 85, 247, 0.65)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(CENTER_X - 240, 18, 480, 30, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f3e8ff";
    ctx.font = "700 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("LEVEL 2 — FASTER ATTACKS & SYNCOPATED RHYTHMS!", CENTER_X, 37);
  }

  ctx.restore();
}

function drawStaticObstacles() {
  for (const obs of staticObstacles) {
    // Draw patrol track in Wave 2+ so movement is predictable
    if (wave >= 2) {
      ctx.save();
      ctx.strokeStyle = "rgba(245, 158, 11, 0.22)";
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(obs.baseX - obs.range, obs.y);
      ctx.lineTo(obs.baseX + obs.range, obs.y);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(obs.x, obs.y);
    ctx.strokeStyle = obs.color;
    ctx.fillStyle = "rgba(245, 158, 11, 0.14)";
    ctx.shadowColor = obs.color;
    ctx.shadowBlur = 12;
    ctx.lineWidth = 2.5;

    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + Math.PI / 6;
      const px = Math.cos(a) * obs.radius;
      const py = Math.sin(a) * obs.radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner hazard core
    ctx.fillStyle = "rgba(254, 243, 199, 0.7)";
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawPlayerCharacter() {
  const bobOffset = Math.sin(playerBob) * 3;
  const px = PLAYER_X;
  const py = PLAYER_Y + bobOffset;

  ctx.save();

  // Ambient aura under player
  const aura = ctx.createRadialGradient(px, py, 4, px, py, CORE_RADIUS * 2.2);
  aura.addColorStop(0, corePulse > 0 ? "rgba(239, 68, 68, 0.7)" : "rgba(56, 189, 248, 0.55)");
  aura.addColorStop(1, "rgba(56, 189, 248, 0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(px, py, CORE_RADIUS * 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Hover thruster glow at bottom
  ctx.fillStyle = corePulse > 0 ? "#f87171" : "#22d3ee";
  ctx.beginPath();
  ctx.ellipse(px, py + 22, 12 + beatPulse * 3, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Armored body / torso
  ctx.fillStyle = corePulse > 0 ? "#991b1b" : "#0f172a";
  ctx.strokeStyle = corePulse > 0 ? "#ef4444" : "#38bdf8";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(px - 16, py - 10, 32, 26, 8);
  ctx.fill();
  ctx.stroke();

  // Audio core chest emblem (pulses on beat)
  ctx.fillStyle = corePulse > 0 ? "#fca5a5" : "#38bdf8";
  ctx.beginPath();
  ctx.arc(px, py + 4, 5 + beatPulse * 2, 0, Math.PI * 2);
  ctx.fill();

  // Head / Visor
  ctx.fillStyle = "#1e293b";
  ctx.strokeStyle = "#38bdf8";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(px, py - 18, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Glowing visor eye strip facing shield aim direction
  const lookX = Math.cos(shieldAngle) * 4;
  const lookY = Math.sin(shieldAngle) * 3;
  ctx.fillStyle = corePulse > 0 ? "#ef4444" : "#22d3ee";
  ctx.beginPath();
  ctx.roundRect(px - 6 + lookX, py - 21 + lookY, 12, 5, 2.5);
  ctx.fill();

  // Level 1 two-step tutorial banner & Level 2 announcement
  if (wave === 1 && level1Step > 0) {
    const msg =
      level1Step === 1
        ? "LEVEL 1 — STEP 1: PRESS SPACE OR TAP WHEN THE RING REACHES YOUR SHIELD"
        : "LEVEL 1 — STEP 2: AIM WITH MOUSE / ARROWS & BLOCK ON THE BEAT";
    ctx.fillStyle = "rgba(15, 23, 42, 0.8)";
    ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(CENTER_X - 280, 18, 560, 30, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#e0f2fe";
    ctx.font = "600 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(msg, CENTER_X, 37);
  } else if (wave === 2 && elapsedWaveTime < 4.5) {
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.strokeStyle = "rgba(168, 85, 247, 0.65)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(CENTER_X - 240, 18, 480, 30, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f3e8ff";
    ctx.font = "700 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("LEVEL 2 — FASTER ATTACKS & SYNCOPATED RHYTHMS!", CENTER_X, 37);
  }

  ctx.restore();
}

function drawTimingIndicator() {
  if (gameState !== STATES.PLAYING) return;

  const beatInterval = 60 / bpm;
  const beatProgress = Math.min(1, beatTimer / beatInterval);

  // Find the nearest incoming attack approaching the shield
  let nearestEta = Infinity;
  for (const w of waves) {
    const dist = Math.hypot(w.x - PLAYER_X, w.y - PLAYER_Y);
    if (dist > SHIELD_RADIUS) {
      const eta = (dist - SHIELD_RADIUS) / w.speed;
      if (eta < nearestEta) nearestEta = eta;
    }
  }

  ctx.save();

  // Beat countdown bar below the player
  const barW = 140;
  const barH = 6;
  const barX = PLAYER_X - barW / 2;
  const barY = PLAYER_Y + 38;

  ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
  ctx.strokeStyle = "rgba(56, 189, 248, 0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 3);
  ctx.fill();
  ctx.stroke();

  const inWindow = nearestEta <= SHIELD_ACTIVE_DURATION;
  ctx.fillStyle = inWindow ? "#22d3ee" : "#a855f7";
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW * beatProgress, barH, 3);
  ctx.fill();

  // Timing prompt when an attack is in the shield window
  ctx.font = "700 11px system-ui, sans-serif";
  ctx.textAlign = "center";
  if (inWindow) {
    ctx.fillStyle = "#f8fafc";
    ctx.fillText("ACTIVATE SHIELD!", PLAYER_X, barY + 20);
  } else if (nearestEta < 2.0) {
    ctx.fillStyle = "#94a3b8";
    ctx.fillText(`IMPACT: ${nearestEta.toFixed(1)}s`, PLAYER_X, barY + 20);
  }

  // Level 1 two-step tutorial banner & Level 2 announcement
  if (wave === 1 && level1Step > 0) {
    const msg =
      level1Step === 1
        ? "LEVEL 1 — STEP 1: PRESS SPACE OR TAP WHEN THE RING REACHES YOUR SHIELD"
        : "LEVEL 1 — STEP 2: AIM WITH MOUSE / ARROWS & BLOCK ON THE BEAT";
    ctx.fillStyle = "rgba(15, 23, 42, 0.8)";
    ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(CENTER_X - 280, 18, 560, 30, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#e0f2fe";
    ctx.font = "600 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(msg, CENTER_X, 37);
  } else if (wave === 2 && elapsedWaveTime < 4.5) {
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.strokeStyle = "rgba(168, 85, 247, 0.65)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(CENTER_X - 240, 18, 480, 30, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f3e8ff";
    ctx.font = "700 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("LEVEL 2 — FASTER ATTACKS & SYNCOPATED RHYTHMS!", CENTER_X, 37);
  }

  ctx.restore();
}

function drawShield() {
  const isActive = shieldActiveTimer > 0;
  const animRadius = SHIELD_RADIUS + beatPulse * 2.5 + shieldBlockAnim * 5;
  const startAngle = shieldAngle - SHIELD_ARC_SPAN / 2;
  const endAngle = shieldAngle + SHIELD_ARC_SPAN / 2;

  ctx.save();
  ctx.lineCap = "round";

  if (!isActive) {
    // Standby aiming arc (dimmed dashed guide)
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(56, 189, 248, 0.28)";
    ctx.beginPath();
    ctx.arc(PLAYER_X, PLAYER_Y, animRadius, startAngle, endAngle);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Expanding shockwave arc on block
  if (shieldBlockAnim > 0) {
    ctx.lineWidth = 3;
    ctx.strokeStyle = `rgba(224, 242, 254, ${shieldBlockAnim * 0.7})`;
    ctx.beginPath();
    ctx.arc(
      PLAYER_X,
      PLAYER_Y,
      SHIELD_RADIUS + (1 - shieldBlockAnim) * 26,
      startAngle - 0.08,
      endAngle + 0.08
    );
    ctx.stroke();
  }

  // Outer neon bloom
  ctx.lineWidth = SHIELD_THICKNESS + 6;
  ctx.strokeStyle = shieldFlash > 0 ? "rgba(248, 250, 252, 0.45)" : "rgba(56, 189, 248, 0.28)";
  ctx.shadowColor = "#38bdf8";
  ctx.shadowBlur = 20 + shieldFlash * 16 + beatPulse * 6;
  ctx.beginPath();
  ctx.arc(PLAYER_X, PLAYER_Y, animRadius, startAngle, endAngle);
  ctx.stroke();

  // Main glowing arc
  ctx.lineWidth = SHIELD_THICKNESS;
  ctx.strokeStyle = shieldFlash > 0 ? "#ffffff" : "#22d3ee";
  ctx.beginPath();
  ctx.arc(PLAYER_X, PLAYER_Y, animRadius, startAngle, endAngle);
  ctx.stroke();

  // Inner bright core line
  ctx.lineWidth = 3;
  ctx.strokeStyle = "#e0f2fe";
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(PLAYER_X, PLAYER_Y, animRadius, startAngle, endAngle);
  ctx.stroke();

  // Energy nodes at shield endpoints
  [startAngle, endAngle].forEach((a) => {
    const nx = PLAYER_X + Math.cos(a) * animRadius;
    const ny = PLAYER_Y + Math.sin(a) * animRadius;
    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.arc(nx, ny, 4.5 + shieldFlash * 1.5, 0, Math.PI * 2);
    ctx.fill();
  });

  // Level 1 two-step tutorial banner & Level 2 announcement
  if (wave === 1 && level1Step > 0) {
    const msg =
      level1Step === 1
        ? "LEVEL 1 — STEP 1: PRESS SPACE OR TAP WHEN THE RING REACHES YOUR SHIELD"
        : "LEVEL 1 — STEP 2: AIM WITH MOUSE / ARROWS & BLOCK ON THE BEAT";
    ctx.fillStyle = "rgba(15, 23, 42, 0.8)";
    ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(CENTER_X - 280, 18, 560, 30, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#e0f2fe";
    ctx.font = "600 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(msg, CENTER_X, 37);
  } else if (wave === 2 && elapsedWaveTime < 4.5) {
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.strokeStyle = "rgba(168, 85, 247, 0.65)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(CENTER_X - 240, 18, 480, 30, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#f3e8ff";
    ctx.font = "700 12px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("LEVEL 2 — FASTER ATTACKS & SYNCOPATED RHYTHMS!", CENTER_X, 37);
  }

  ctx.restore();
}

function drawWavesAndObstacles() {
  for (const w of waves) {
    const distToShield = Math.max(0, Math.hypot(w.x - PLAYER_X, w.y - PLAYER_Y) - SHIELD_RADIUS);
    const eta = distToShield / w.speed;

    // Approach timing ring that shrinks as the attack nears the shield
    if (eta > 0 && eta < 1.2) {
      const approachRadius = w.radius + eta * 28;
      ctx.save();
      ctx.strokeStyle = eta <= SHIELD_ACTIVE_DURATION ? "#f8fafc" : w.color;
      ctx.globalAlpha = eta <= SHIELD_ACTIVE_DURATION ? 0.85 : 0.35;
      ctx.lineWidth = eta <= SHIELD_ACTIVE_DURATION ? 2 : 1.2;
      ctx.beginPath();
      ctx.arc(w.x, w.y, approachRadius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.shadowColor = w.color;
    ctx.shadowBlur = 14;

    if (w.type === "obstacle") {
      // Rotating neon hexagon obstacle
      ctx.translate(w.x, w.y);
      ctx.rotate(w.rotation);
      ctx.strokeStyle = w.color;
      ctx.fillStyle = "rgba(245, 158, 11, 0.25)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const px = Math.cos(a) * w.radius;
        const py = Math.sin(a) * w.radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner pulsing frequency ring
      ctx.strokeStyle = "#fef3c7";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 5 + Math.sin(w.phase) * 2, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // Animated directional sound-wave attack facing travel direction
      ctx.translate(w.x, w.y);
      ctx.rotate(w.angle);

      const pulse = Math.sin(w.phase) * 2.5;

      // Trailing sound-wave arcs
      for (let ring = 0; ring < 3; ring++) {
        const offsetX = -ring * 7;
        const arcR = w.radius + ring * 4 + pulse * 0.5;
        ctx.strokeStyle = w.color;
        ctx.lineWidth = 2.5 - ring * 0.5;
        ctx.lineCap = "round";
        ctx.globalAlpha = 0.9 - ring * 0.28;
        ctx.beginPath();
        ctx.arc(offsetX, 0, arcR, -Math.PI * 0.42, Math.PI * 0.42);
        ctx.stroke();
      }

      // Glowing wave core
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.arc(0, 0, w.radius * 0.42 + pulse * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  drawBackground();
  drawStaticObstacles();
  drawPlayerCharacter();
  drawShield();
  drawTimingIndicator();
  drawWavesAndObstacles();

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

  // Draw floating timing feedback
  for (const ft of floatingTexts) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
    ctx.fillStyle = ft.color;
    ctx.font = "700 13px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(ft.text, ft.x, ft.y);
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
  shieldAngle = Math.atan2(y - PLAYER_Y, x - PLAYER_X);
}

canvas.addEventListener("mousemove", (e) => {
  if (gameState === STATES.PLAYING) {
    aimAtPointer(e.clientX, e.clientY);
  }
});

canvas.addEventListener("mousedown", () => {
  if (gameState === STATES.PLAYING) {
    activateShield();
  }
});

canvas.addEventListener(
  "touchstart",
  (e) => {
    if (gameState === STATES.PLAYING && e.touches.length > 0) {
      e.preventDefault();
      aimAtPointer(e.touches[0].clientX, e.touches[0].clientY);
      activateShield();
    }
  },
  { passive: false }
);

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

  if (e.key === " ") {
    e.preventDefault();
    if (gameState === STATES.PLAYING) {
      activateShield();
    } else if (gameState === STATES.MENU || gameState === STATES.GAME_OVER) {
      startGame();
    }
  }
});

window.addEventListener("keyup", (e) => {
  if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") keys.left = false;
  if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") keys.right = false;
});

// UI Buttons
startBtn.addEventListener("click", () => startGame(1));
startLevel2Btn.addEventListener("click", () => startGame(2));
instructionsBtn.addEventListener("click", () => {
  gameState = STATES.INSTRUCTIONS;
  setOverlay(gameState);
});
backToMenuBtn.addEventListener("click", () => {
  gameState = STATES.MENU;
  setOverlay(gameState);
});
resumeBtn.addEventListener("click", togglePause);
pauseRestartBtn.addEventListener("click", () => startGame(wave));
nextLevelBtn.addEventListener("click", () => startGame(wave + 1));
victoryMenuBtn.addEventListener("click", () => {
  gameState = STATES.MENU;
  setOverlay(gameState);
});
restartBtn.addEventListener("click", () => startGame(1));
gameOverMenuBtn.addEventListener("click", () => {
  gameState = STATES.MENU;
  setOverlay(gameState);
});

function syncMuteUI(muted) {
  muteBtn.textContent = muted ? "🔇" : "🔊";
  menuMuteBtn.textContent = muted ? "SOUND: OFF" : "SOUND: ON";
}

muteBtn.addEventListener("click", () => {
  syncMuteUI(soundFX.toggleMute());
});

menuMuteBtn.addEventListener("click", () => {
  syncMuteUI(soundFX.toggleMute());
});

volumeSlider.addEventListener("input", (e) => {
  soundFX.setVolume(Number(e.target.value) / 100);
});

// Initialize
initStars();
initStaticObstacles();
if (level2Unlocked) {
  startLevel2Btn.style.display = "inline-block";
}
bestScoreEl.textContent = bestScore;
setOverlay(STATES.MENU);
requestAnimationFrame((t) => {
  lastTime = t;
  loop(t);
});
