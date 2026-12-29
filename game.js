(() => {
  'use strict';

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  const hud = document.getElementById('hud');
  const controlsHint = document.getElementById('controlsHint');
  const titleOverlay = document.getElementById('titleOverlay');
  const titleNextBtn = document.getElementById('titleNextBtn');
  const unlockGameBtn = document.getElementById('unlockGameBtn');
  const menuOverlay = document.getElementById('menuOverlay');
  const endOverlay = document.getElementById('endOverlay');
  const startBtn = document.getElementById('startBtn');
  const nextBtn = document.getElementById('nextBtn');
  const muteBtn = document.getElementById('muteBtn');
  const homeBtn = document.getElementById('homeBtn');
  const menuHomeBtn = document.getElementById('menuHomeBtn');
  const howToBtn = document.getElementById('howToBtn');
  const titleHowToBtn = document.getElementById('titleHowToBtn');
  const closeHowToBtn = document.getElementById('closeHowToBtn');
  const howToOverlay = document.getElementById('howToOverlay');
  const livesContainer = document.getElementById('livesContainer');

  const sectorVal = document.getElementById('sectorVal');
  const traysVal = document.getElementById('traysVal');
  const hpBar = document.getElementById('hpBar');
  const hpVal = document.getElementById('hpVal');
  const scoreVal = document.getElementById('scoreVal');
  const timeVal = document.getElementById('timeVal');
  const phaseBadge = document.getElementById('phaseBadge');
  const phaseLabel = document.getElementById('phaseLabel');
  const phaseProgress = document.getElementById('phaseProgress');

  const endEyebrow = document.getElementById('endEyebrow');
  const endTitle = document.getElementById('endTitle');
  const endDesc = document.getElementById('endDesc');
  const endScore = document.getElementById('endScore');
  const endTime = document.getElementById('endTime');
  const endHp = document.getElementById('endHp');

  const WORLD_W = 1280;
  const WORLD_H = 720;
  const GRAVITY = 1350;

  const PHASES = ['red', 'amber', 'cyan'];
  const PHASE_META = {
    red:   { label: 'RED PHASE',   color: '#ff4757', cls: 'phase-red' },
    amber: { label: 'AMBER PHASE', color: '#ffb020', cls: 'phase-amber' },
    cyan:  { label: 'CYAN PHASE',  color: '#00e5ff', cls: 'phase-cyan' }
  };

  class SoundFX {
    constructor() { this.ctx = null; this.muted = false; }
    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    }
    toggleMute() { this.muted = !this.muted; return this.muted; }
    tone(freq, dur, type = 'sine', vol = 0.08, slide = null) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slide !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slide), now + dur);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain); gain.connect(this.ctx.destination);
      osc.start(now); osc.stop(now + dur);
    }
    jump() { this.tone(240, 0.14, 'triangle', 0.07, 480); }
    key() { this.tone(660, 0.12, 'sine', 0.09, 990); }
    valve() { this.tone(420, 0.16, 'triangle', 0.09, 680); }
    hurt() { this.tone(160, 0.22, 'sawtooth', 0.07, 70); }
    bounce() { this.tone(190, 0.22, 'sine', 0.1, 720); }
    powerup() { this.tone(520, 0.1, 'triangle', 0.09); setTimeout(() => this.tone(780, 0.18, 'triangle', 0.09), 70); }
    step() { this.tone(110 + Math.random() * 40, 0.04, 'triangle', 0.025, 70); }
    drip() { this.tone(1200 + Math.random() * 400, 0.07, 'sine', 0.02, 700); }
    clear() { [440, 554, 659, 880].forEach((f, i) => setTimeout(() => this.tone(f, 0.2, 'triangle', 0.08), i * 85)); }
  }
  const sfx = new SoundFX();

  // ---- Handcrafted 2D Side-Scrolling Mine Levels ----
  const LEVELS = [
    {
      name: 'UPPER SHAFT',
      phaseDuration: 5.5,
      spawn: { x: 100, y: 560 },
      platforms: [
        { x: 0, y: 630, w: 1280, h: 90 },
        { x: 220, y: 515, w: 200, h: 24 },
        { x: 500, y: 420, w: 230, h: 24 },
        { x: 800, y: 500, w: 220, h: 24 },
        { x: 820, y: 315, w: 220, h: 24 }
      ],
      keys: [
        { x: 320, y: 470 },
        { x: 930, y: 270 }
      ],
      valves: [
        { x: 615, y: 382 },
        { x: 910, y: 462 }
      ],
      barriers: [],
      hazards: [
        { x: 540, y: 595, r: 18, vx: 115, minX: 290, maxX: 720 }
      ],
      spikes: [
        { x: 430, y: 630, w: 72 },
        { x: 960, y: 630, w: 72 }
      ],
      springs: [
        { x: 185, y: 618 },
        { x: 760, y: 618 }
      ],
      powerups: [
        { x: 260, y: 470, type: 'shield' },
        { x: 560, y: 375, type: 'speed' }
      ],
      exit: { x: 1170, y: 575 }
    },
    {
      name: 'MAGNETIC TUNNEL',
      phaseDuration: 4.5,
      spawn: { x: 90, y: 560 },
      platforms: [
        { x: 0, y: 630, w: 1280, h: 90 },
        { x: 180, y: 520, w: 170, h: 24 },
        { x: 420, y: 430, w: 200, h: 24 },
        { x: 690, y: 350, w: 190, h: 24 },
        { x: 940, y: 440, w: 210, h: 24 },
        { x: 260, y: 280, w: 190, h: 24 }
      ],
      keys: [
        { x: 355, y: 235 },
        { x: 785, y: 305 },
        { x: 1045, y: 395 }
      ],
      valves: [
        { x: 520, y: 392 },
        { x: 785, y: 312 },
        { x: 1045, y: 402 }
      ],
      barriers: [
        { x: 375, y: 310, w: 18, h: 220, color: 'red' },
        { x: 650, y: 190, w: 18, h: 250, color: 'amber' },
        { x: 900, y: 290, w: 18, h: 260, color: 'cyan' }
      ],
      hazards: [
        { x: 520, y: 590, r: 20, vx: 150, minX: 220, maxX: 980 }
      ],
      spikes: [
        { x: 320, y: 630, w: 78 },
        { x: 740, y: 630, w: 78 },
        { x: 1030, y: 630, w: 68 }
      ],
      springs: [
        { x: 130, y: 618 },
        { x: 660, y: 618 }
      ],
      powerups: [
        { x: 470, y: 385, type: 'medkit' },
        { x: 300, y: 235, type: 'shield' }
      ],
      exit: { x: 1180, y: 575 }
    },
    {
      name: 'COBALT CORE SHAFT',
      phaseDuration: 3.8,
      spawn: { x: 85, y: 560 },
      platforms: [
        { x: 0, y: 630, w: 1280, h: 90 },
        { x: 150, y: 525, w: 150, h: 24 },
        { x: 360, y: 430, w: 160, h: 24 },
        { x: 580, y: 335, w: 170, h: 24 },
        { x: 810, y: 255, w: 170, h: 24 },
        { x: 850, y: 470, w: 200, h: 24 },
        { x: 240, y: 250, w: 170, h: 24 }
      ],
      keys: [
        { x: 325, y: 205 },
        { x: 665, y: 290 },
        { x: 895, y: 210 },
        { x: 950, y: 425 }
      ],
      valves: [
        { x: 440, y: 392 },
        { x: 665, y: 297 },
        { x: 895, y: 217 },
        { x: 950, y: 432 }
      ],
      barriers: [
        { x: 330, y: 240, w: 18, h: 220, color: 'red' },
        { x: 550, y: 200, w: 18, h: 250, color: 'cyan' },
        { x: 780, y: 180, w: 18, h: 260, color: 'amber' },
        { x: 1060, y: 320, w: 18, h: 290, color: 'red' }
      ],
      hazards: [
        { x: 420, y: 590, r: 20, vx: 185, minX: 160, maxX: 1020 },
        { x: 640, y: 160, r: 18, vx: -155, minX: 220, maxX: 1000 }
      ],
      spikes: [
        { x: 260, y: 630, w: 80 },
        { x: 640, y: 630, w: 90 },
        { x: 980, y: 630, w: 80 }
      ],
      springs: [
        { x: 115, y: 618 },
        { x: 530, y: 618 },
        { x: 890, y: 618 }
      ],
      powerups: [
        { x: 200, y: 480, type: 'speed' },
        { x: 290, y: 205, type: 'medkit' },
        { x: 960, y: 210, type: 'shield' }
      ],
      exit: { x: 1185, y: 575 }
    }
  ];

  // ---- State ----
  let state = 'title';
  let levelIdx = 0;
  let score = 0;
  let elapsed = 0;
  let lives = 3;
  let hp = 100;
  let phaseIdx = 0;
  let phaseTimer = 5;
  let keysCollected = 0;
  let exitOpen = false;
  let lastTs = 0;

  let player = null;
  let platforms = [];
  let cobaltKeys = [];
  let valves = [];
  let barriers = [];
  let hazards = [];
  let spikes = [];
  let springs = [];
  let powerups = [];
  let particles = [];
  let soilFall = [];
  let stepTimer = 0;
  let dripTimer = 2.0;
  let hasShield = false;
  let speedTimer = 0;
  let input = new Set();

  // Ambient falling soil & mine dust particles
  for (let i = 0; i < 48; i++) {
    soilFall.push({
      x: Math.random() * WORLD_W,
      y: Math.random() * WORLD_H,
      r: 1.5 + Math.random() * 3.5,
      vy: 35 + Math.random() * 85,
      vx: (Math.random() - 0.5) * 18,
      color: Math.random() < 0.6 ? '#8b6f4e' : (Math.random() < 0.5 ? '#5c4033' : '#c2a67d')
    });
  }

  // ---- Events ----
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    input.add(e.code);
    if (state === 'playing' && (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW')) tryJump();
    if (state === 'playing' && e.code === 'KeyE') tryUnlockValve();
  });
  window.addEventListener('keyup', (e) => input.delete(e.code));

  titleNextBtn.addEventListener('click', () => { sfx.unlock(); setOverlay('menu'); });
  unlockGameBtn.addEventListener('click', () => {
    sfx.unlock(); score = 0; elapsed = 0; lives = 3;
    loadLevel(0); setOverlay('playing');
  });
  menuHomeBtn.addEventListener('click', () => { sfx.unlock(); setOverlay('title'); });
  homeBtn.addEventListener('click', () => { sfx.unlock(); howToOverlay.classList.add('hidden'); setOverlay('title'); });

  const openHowTo = () => { sfx.unlock(); howToOverlay.classList.remove('hidden'); };
  howToBtn.addEventListener('click', openHowTo);
  titleHowToBtn.addEventListener('click', openHowTo);
  closeHowToBtn.addEventListener('click', () => howToOverlay.classList.add('hidden'));

  startBtn.addEventListener('click', () => {
    sfx.unlock(); score = 0; elapsed = 0; lives = 3;
    loadLevel(0); setOverlay('playing');
  });
  nextBtn.addEventListener('click', () => {
    sfx.unlock();
    if (state === 'sector_clear') { loadLevel(levelIdx + 1); setOverlay('playing'); }
    else { score = 0; elapsed = 0; lives = 3; loadLevel(0); setOverlay('playing'); }
  });
  muteBtn.addEventListener('click', () => { muteBtn.textContent = sfx.toggleMute() ? '🔇' : '🔊'; });

  function setOverlay(next) {
    state = next;
    titleOverlay.classList.toggle('hidden', state !== 'title');
    menuOverlay.classList.toggle('hidden', state !== 'menu');
    endOverlay.classList.toggle('hidden', !['sector_clear', 'gameover', 'victory'].includes(state));
    hud.classList.toggle('hidden', state === 'title' || state === 'menu');
    controlsHint.classList.toggle('hidden', state !== 'playing');
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
  }
  window.addEventListener('resize', resize);
  resize();

  function loadLevel(idx) {
    levelIdx = idx;
    const lv = LEVELS[idx];
    hp = 100;
    keysCollected = 0;
    exitOpen = false;
    phaseIdx = 0;
    phaseTimer = lv.phaseDuration;
    particles = [];
    platforms = lv.platforms.map(p => ({ ...p }));
    cobaltKeys = lv.keys.map(k => ({ ...k, taken: false }));
    valves = lv.valves.map(v => ({ ...v, open: false }));
    barriers = lv.barriers.map(b => ({ ...b }));
    hazards = lv.hazards.map(h => ({ ...h }));
    spikes = (lv.spikes || []).map(s => ({ ...s }));
    springs = (lv.springs || []).map(s => ({ ...s, compress: 0 }));
    powerups = (lv.powerups || []).map(p => ({ ...p, taken: false }));
    hasShield = false;
    speedTimer = 0;
    player = { x: lv.spawn.x, y: lv.spawn.y, w: 32, h: 48, vx: 0, vy: 0, onGround: false, facing: 1, invuln: 0 };
    updateHUD();
  }

  function tryJump() {
    if (player && player.onGround) {
      player.vy = -730;
      player.onGround = false;
      sfx.jump();
      burst(player.x + player.w / 2, player.y + player.h, 6, '#d6b892');
    }
  }

  function tryUnlockValve() {
    const px = player.x + player.w / 2;
    const py = player.y + player.h / 2;
    for (const v of valves) {
      if (v.open) continue;
      if (Math.hypot(px - v.x, py - v.y) <= 72) {
        if (keysCollected > 0) {
          keysCollected--;
          v.open = true;
          score += 200;
          sfx.valve();
          burst(v.x, v.y, 18, '#22d3a6');
        } else {
          sfx.hurt();
        }
        return;
      }
    }
  }

  function hurtPlayer(amt) {
    if (player.invuln > 0) return;
    if (hasShield) {
      hasShield = false;
      player.invuln = 1.0;
      sfx.bounce();
      burst(player.x + player.w / 2, player.y + player.h / 2, 14, '#38bdf8');
      return;
    }
    hp = Math.max(0, hp - amt);
    player.invuln = 1.0;
    sfx.hurt();
    burst(player.x + player.w / 2, player.y + player.h / 2, 12, '#ff4757');
    if (hp <= 0) {
      if (lives > 1) {
        lives--; hp = 100; player.invuln = 1.6;
        player.x = LEVELS[levelIdx].spawn.x; player.y = LEVELS[levelIdx].spawn.y; player.vy = 0;
      } else {
        lives = 0; endGame('gameover');
      }
    }
    updateHUD();
  }

  function burst(x, y, n, color) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = 40 + Math.random() * 140;
      particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 3 + Math.random() * 4, life: 0.45, color });
    }
  }

  function endGame(result) {
    endScore.textContent = Math.floor(score);
    endTime.textContent = fmtTime(elapsed);
    endHp.textContent = `${Math.round(hp)}%`;
    if (result === 'sector_clear') {
      sfx.clear();
      endEyebrow.textContent = `LEVEL ${levelIdx + 1} // ${LEVELS[levelIdx].name}`;
      endTitle.textContent = 'VALVES STERILIZED';
      endDesc.textContent = 'All autoclave valves unlocked and sealed. Proceed deeper into the cobalt mine!';
      nextBtn.textContent = 'NEXT LEVEL';
    } else if (result === 'victory') {
      sfx.clear();
      endEyebrow.textContent = 'MINE SECURED';
      endTitle.textContent = 'MISSION COMPLETE';
      endDesc.textContent = 'Every cobalt key collected and every autoclave valve sterilized. Great platforming!';
      nextBtn.textContent = 'PLAY AGAIN';
    } else {
      endEyebrow.textContent = 'OUT OF LIVES';
      endTitle.textContent = 'GAME OVER';
      endDesc.textContent = 'Hazards breached your engineer suit. Jump carefully and collect cobalt keys first.';
      nextBtn.textContent = 'TRY AGAIN';
    }
    setOverlay(result);
  }

  function fmtTime(s) {
    const t = Math.floor(s);
    return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
  }

  function updateHUD() {
    const done = valves.filter(v => v.open).length;
    sectorVal.textContent = `${levelIdx + 1} / ${LEVELS.length}`;
    traysVal.textContent = `${done}/${valves.length} (🔑${keysCollected})`;
    hpVal.textContent = Math.round(hp);
    hpBar.style.width = `${hp}%`;
    scoreVal.textContent = Math.floor(score);
    timeVal.textContent = fmtTime(elapsed);
    livesContainer.querySelectorAll('.life-btn').forEach((b, i) => b.classList.toggle('active', i < lives));

    const lv = LEVELS[levelIdx];
    const pKey = PHASES[phaseIdx];
    if (barriers.length === 0) {
      phaseBadge.className = 'phase-badge phase-cyan';
      phaseLabel.textContent = 'SAFE SHAFT';
      phaseProgress.style.width = '100%';
    } else {
      phaseBadge.className = `phase-badge ${PHASE_META[pKey].cls}`;
      phaseLabel.textContent = PHASE_META[pKey].label;
      phaseProgress.style.width = `${(phaseTimer / lv.phaseDuration) * 100}%`;
    }
  }

  function update(dt) {
    if (state !== 'playing') return;
    const lv = LEVELS[levelIdx];
    elapsed += dt;
    if (player.invuln > 0) player.invuln = Math.max(0, player.invuln - dt);

    phaseTimer -= dt;
    if (phaseTimer <= 0) {
      phaseIdx = (phaseIdx + 1) % PHASES.length;
      phaseTimer = lv.phaseDuration;
    }

    // Horizontal movement (with optional Speed Boots boost)
    if (speedTimer > 0) speedTimer = Math.max(0, speedTimer - dt);
    let move = 0;
    if (input.has('KeyA') || input.has('ArrowLeft')) move -= 1;
    if (input.has('KeyD') || input.has('ArrowRight')) move += 1;
    player.vx = move * (speedTimer > 0 ? 440 : 320);
    if (move !== 0) player.facing = move;

    // Footstep sound & ambient water drip
    if (player.onGround && move !== 0) {
      stepTimer -= dt;
      if (stepTimer <= 0) { sfx.step(); stepTimer = 0.24; }
    }
    dripTimer -= dt;
    if (dripTimer <= 0) { sfx.drip(); dripTimer = 2.6 + Math.random() * 2.5; }

    // Physics
    player.x += player.vx * dt;
    player.x = Math.max(12, Math.min(WORLD_W - player.w - 12, player.x));

    player.vy += GRAVITY * dt;
    const prevBottom = player.y + player.h;
    player.y += player.vy * dt;
    player.onGround = false;

    for (const p of platforms) {
      if (player.x + player.w > p.x && player.x < p.x + p.w) {
        if (player.vy >= 0 && prevBottom <= p.y + 14 && player.y + player.h >= p.y) {
          player.y = p.y - player.h;
          player.vy = 0;
          player.onGround = true;
        }
      }
    }

    // Collect cobalt keys
    const cx = player.x + player.w / 2;
    const cy = player.y + player.h / 2;

    // Spring Steam Vent Bounce Pads
    for (const sp of springs) {
      if (sp.compress > 0) sp.compress = Math.max(0, sp.compress - dt * 5);
      if (player.vy >= 0 && Math.abs(cx - sp.x) <= 32 && Math.abs((player.y + player.h) - sp.y) <= 18) {
        player.vy = -960;
        player.onGround = false;
        sp.compress = 1;
        sfx.bounce();
        burst(sp.x, sp.y - 6, 14, '#e0f2fe');
      }
    }

    // Power-Ups (Shield, Speed Boots, Medkit)
    for (const pu of powerups) {
      if (pu.taken) continue;
      if (Math.hypot(cx - pu.x, cy - pu.y) <= 34) {
        pu.taken = true;
        sfx.powerup();
        if (pu.type === 'shield') {
          hasShield = true;
          burst(pu.x, pu.y, 14, '#38bdf8');
        } else if (pu.type === 'speed') {
          speedTimer = 8.0;
          burst(pu.x, pu.y, 14, '#facc15');
        } else if (pu.type === 'medkit') {
          hp = Math.min(100, hp + 40);
          burst(pu.x, pu.y, 14, '#22d3a6');
        }
        score += 150;
      }
    }

    for (const k of cobaltKeys) {
      if (!k.taken && Math.hypot(cx - k.x, cy - k.y) <= 34) {
        k.taken = true;
        keysCollected++;
        score += 100;
        sfx.key();
        burst(k.x, k.y, 12, '#38bdf8');
      }
    }

    // Auto-unlock valve when engineer lands right on it with a key
    for (const v of valves) {
      if (!v.open && keysCollected > 0 && Math.hypot(cx - v.x, cy - v.y) <= 44) {
        keysCollected--;
        v.open = true;
        score += 200;
        sfx.valve();
        burst(v.x, v.y, 18, '#22d3a6');
      }
    }

    // Check exit
    if (valves.every(v => v.open)) exitOpen = true;
    if (exitOpen && Math.hypot(cx - lv.exit.x, cy - lv.exit.y) <= 52) {
      score += 400;
      if (levelIdx + 1 < LEVELS.length) endGame('sector_clear');
      else endGame('victory');
      return;
    }

    // Active barriers
    const activeColor = PHASES[phaseIdx];
    for (const b of barriers) {
      if (b.color === activeColor &&
          player.x + player.w > b.x && player.x < b.x + b.w &&
          player.y + player.h > b.y && player.y < b.y + b.h) {
        hurtPlayer(16);
      }
    }

    // Moving magnetic ore hazards
    for (const h of hazards) {
      h.x += h.vx * dt;
      if (h.x <= h.minX || h.x >= h.maxX) h.vx *= -1;
      if (Math.hypot(cx - h.x, cy - h.y) <= h.r + 20) hurtPlayer(20);
    }

    // Floor Spike Trap obstacles
    for (const sp of spikes) {
      if (player.x + player.w > sp.x + 6 && player.x < sp.x + sp.w - 6 &&
          player.y + player.h > sp.y - 18 && player.y < sp.y) {
        hurtPlayer(18);
        player.vy = -420;
      }
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    // Continuous falling soil & pebbles from the mine ceiling
    for (const s of soilFall) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.y > WORLD_H) {
        s.y = -8;
        s.x = Math.random() * WORLD_W;
      }
      if (s.x < 0) s.x = WORLD_W;
      if (s.x > WORLD_W) s.x = 0;
    }

    updateHUD();
  }

  function render() {
    ctx.fillStyle = '#110c08';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const scale = Math.min(canvas.width / WORLD_W, canvas.height / WORLD_H);
    const ox = (canvas.width - WORLD_W * scale) / 2;
    const oy = (canvas.height - WORLD_H * scale) / 2;

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // Rich subterranean underground mine backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, WORLD_H);
    bg.addColorStop(0, '#18110c');
    bg.addColorStop(0.55, '#231811');
    bg.addColorStop(1, '#2f2117');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Rock cavern strata arches
    ctx.strokeStyle = 'rgba(255, 224, 178, 0.05)';
    ctx.lineWidth = 3;
    for (let y = 90; y < WORLD_H - 100; y += 90) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(320, y - 18, 960, y + 18, WORLD_W, y);
      ctx.stroke();
    }

    // Timber support beams & warm hanging mine lanterns
    for (let x = 120; x < WORLD_W; x += 260) {
      ctx.fillStyle = '#3d281a';
      ctx.fillRect(x, 0, 26, WORLD_H - 90);
      ctx.fillStyle = '#26180f';
      ctx.fillRect(x + 22, 0, 4, WORLD_H - 90);
      // Horizontal brace
      ctx.fillStyle = '#4a3120';
      ctx.fillRect(x - 16, 48, 58, 14);
      // Warm amber lantern glow
      const lg = ctx.createRadialGradient(x + 13, 86, 4, x + 13, 86, 130);
      lg.addColorStop(0, 'rgba(255, 196, 92, 0.28)');
      lg.addColorStop(1, 'rgba(255, 196, 92, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.arc(x + 13, 86, 130, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(x + 8, 80, 10, 12);
    }

    // Earthen & stone mine platforms
    for (const p of platforms) {
      ctx.fillStyle = '#423021';
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.fillStyle = '#6e553d';
      ctx.fillRect(p.x, p.y, p.w, 7);
      ctx.fillStyle = '#2a1d13';
      ctx.fillRect(p.x, p.y + p.h - 4, p.w, 4);
    }

    // Falling soil & rock dust
    for (const s of soilFall) {
      ctx.fillStyle = s.color;
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Spring Steam Vent Bounce Pads
    for (const sp of springs) {
      const h = 16 - sp.compress * 6;
      ctx.fillStyle = '#475569';
      ctx.fillRect(sp.x - 26, sp.y, 52, 12);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(sp.x - 22, sp.y - h, 44, h);
      ctx.fillStyle = '#e0f2fe';
      ctx.font = 'bold 9px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('▲', sp.x, sp.y - h + 11);
    }

    // Power-Ups
    for (const pu of powerups) {
      if (pu.taken) continue;
      const bob = Math.sin(elapsed * 4.5 + pu.x) * 4;
      ctx.save(); ctx.translate(pu.x, pu.y + bob);
      const col = pu.type === 'shield' ? '#38bdf8' : (pu.type === 'speed' ? '#facc15' : '#22d3a6');
      ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)'; ctx.fill();
      ctx.lineWidth = 2.5; ctx.strokeStyle = col; ctx.stroke();
      ctx.fillStyle = col; ctx.font = 'bold 13px Segoe UI, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(pu.type === 'shield' ? '🛡' : (pu.type === 'speed' ? '⚡' : '+'), 0, 1);
      ctx.restore();
    }

    // Exit Airlock
    const ex = LEVELS[levelIdx].exit;
    ctx.fillStyle = exitOpen ? '#0f766e' : '#334155';
    ctx.strokeStyle = exitOpen ? '#22d3a6' : '#64748b';
    ctx.lineWidth = 4;
    ctx.fillRect(ex.x - 32, ex.y - 54, 64, 108);
    ctx.strokeRect(ex.x - 32, ex.y - 54, 64, 108);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(exitOpen ? 'EXIT' : 'LOCKED', ex.x, ex.y);

    // Barriers
    const active = PHASES[phaseIdx];
    for (const b of barriers) {
      const col = PHASE_META[b.color].color;
      if (b.color === active) {
        ctx.fillStyle = col;
        ctx.shadowColor = col; ctx.shadowBlur = 16;
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.shadowBlur = 0;
      } else {
        ctx.strokeStyle = col; ctx.globalAlpha = 0.35;
        ctx.setLineDash([8, 8]); ctx.strokeRect(b.x, b.y, b.w, b.h);
        ctx.setLineDash([]); ctx.globalAlpha = 1;
      }
    }

    // Cobalt Keys
    for (const k of cobaltKeys) {
      if (k.taken) continue;
      const bob = Math.sin(elapsed * 4 + k.x) * 5;
      ctx.save(); ctx.translate(k.x, k.y + bob);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(0, -14); ctx.lineTo(11, 0); ctx.lineTo(0, 14); ctx.lineTo(-11, 0);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    // Autoclave Valves
    for (const v of valves) {
      ctx.save(); ctx.translate(v.x, v.y);
      ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fillStyle = v.open ? '#0d9488' : '#78350f';
      ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = v.open ? '#22d3a6' : '#f59e0b';
      ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 10px Segoe UI, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(v.open ? 'OPEN' : 'VALVE', 0, 4);
      ctx.restore();
    }

    // Floor Spike Traps
    for (const sp of spikes) {
      const count = Math.max(3, Math.floor(sp.w / 18));
      const sw = sp.w / count;
      for (let i = 0; i < count; i++) {
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath();
        ctx.moveTo(sp.x + i * sw, sp.y);
        ctx.lineTo(sp.x + i * sw + sw / 2, sp.y - 20);
        ctx.lineTo(sp.x + (i + 1) * sw, sp.y);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(sp.x + i * sw + sw / 2 - 1.5, sp.y - 18, 3, 4);
      }
    }

    // Moving Hazards
    for (const h of hazards) {
      ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2);
      ctx.fillStyle = '#4c1d95'; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = '#c084fc'; ctx.stroke();
    }

    // Mine Engineer Player (detailed side-scrolling sprite)
    if (player) {
      ctx.save();
      ctx.translate(player.x + player.w / 2, player.y + player.h / 2);
      if (player.facing < 0) ctx.scale(-1, 1);
      if (player.invuln > 0 && Math.floor(player.invuln * 14) % 2 === 0) ctx.globalAlpha = 0.5;

      // Directional headlamp light cone
      const beam = ctx.createRadialGradient(10, -18, 2, 10, -18, 120);
      beam.addColorStop(0, 'rgba(255, 245, 180, 0.35)');
      beam.addColorStop(1, 'rgba(255, 245, 180, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(10, -18);
      ctx.arc(10, -18, 120, -0.35, 0.35);
      ctx.closePath();
      ctx.fill();

      // Backpack oxygen canister
      ctx.fillStyle = '#334155';
      ctx.fillRect(-16, -6, 8, 18);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-15, -4, 6, 4);

      // Boots & dark work pants (animated stride)
      const stride = player.onGround && Math.abs(player.vx) > 20 ? Math.sin(elapsed * 16) * 5 : 0;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-8 + stride, 12, 7, 10);
      ctx.fillRect(1 - stride, 12, 7, 10);
      ctx.fillStyle = '#78350f'; // work boots
      ctx.fillRect(-9 + stride, 20, 9, 5);
      ctx.fillRect(0 - stride, 20, 9, 5);

      // High-vis orange safety vest & coveralls
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(-10, -7, 20, 20);
      // Reflective stripes
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-10, 2, 20, 3);
      ctx.fillRect(-4, -7, 3, 20);
      // Tool belt
      ctx.fillStyle = '#451a03';
      ctx.fillRect(-11, 10, 22, 3);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-2, 10, 5, 3);

      // Head / face
      ctx.fillStyle = '#f5cba7';
      ctx.beginPath();
      ctx.arc(0, -13, 9, 0, Math.PI * 2);
      ctx.fill();
      // Eye
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(4, -15, 2.5, 2.5);

      // Yellow industrial hard hat
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(0, -16, 12, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(-13, -17, 28, 4);
      // Headlamp housing & glowing bulb
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(8, -22, 5, 6);
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = '#fde047'; ctx.shadowBlur = 10;
      ctx.fillRect(12, -21, 3, 4);
      ctx.shadowBlur = 0;

      // Active Shield bubble
      if (hasShield) {
        ctx.beginPath(); ctx.arc(0, 0, 28, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.8)';
        ctx.lineWidth = 2.5; ctx.stroke();
      }

      ctx.restore();
    }

    // Particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / 0.45);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function loop(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
