(() => {
  'use strict';

  // ---- Canvas & DOM ----
  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  const hud = document.getElementById('hud');
  const controlsHint = document.getElementById('controlsHint');
  const titleOverlay = document.getElementById('titleOverlay');
  const titleNextBtn = document.getElementById('titleNextBtn');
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

  // ---- Constants ----
  const WORLD_W = 1280;
  const WORLD_H = 720;

  const PHASES = ['red', 'amber', 'cyan'];
  const PHASE_META = {
    red:   { label: 'RED PHASE',   color: '#ff4757', glow: 'rgba(255, 71, 87, 0.5)',  cls: 'phase-red' },
    amber: { label: 'AMBER PHASE', color: '#ffb020', glow: 'rgba(255, 176, 32, 0.5)', cls: 'phase-amber' },
    cyan:  { label: 'CYAN PHASE',  color: '#00e5ff', glow: 'rgba(0, 229, 255, 0.5)',  cls: 'phase-cyan' }
  };

  // ---- Web Audio Synthesizer ----
  class SoundFX {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }
    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) this.ctx = new AudioCtx();
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    }
    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }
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
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur);
    }
    noise(dur, vol = 0.06, cutoff = 1800) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const bufSize = Math.floor(this.ctx.sampleRate * dur);
      const buffer = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(cutoff, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now);
    }
    valveCycle() { this.noise(0.18, 0.09, 2200); this.tone(320, 0.09, 'triangle', 0.06, 180); }
    ventBurst() { this.noise(0.32, 0.12, 1600); this.tone(180, 0.25, 'sawtooth', 0.04, 90); }
    phaseShift() { this.tone(520, 0.16, 'triangle', 0.05, 680); }
    sterilized() {
      this.tone(523, 0.12, 'sine', 0.08);
      setTimeout(() => this.tone(659, 0.12, 'sine', 0.08), 80);
      setTimeout(() => this.tone(784, 0.25, 'sine', 0.09), 160);
    }
    tremorWarn() { this.tone(95, 0.4, 'sawtooth', 0.03, 70); }
    tremorHit() { this.tone(72, 0.38, 'sawtooth', 0.1, 32); this.noise(0.35, 0.1, 240); }
    hurt() { this.tone(150, 0.2, 'square', 0.06, 65); }
    sectorClear() {
      [440, 554, 659, 880].forEach((f, i) => {
        setTimeout(() => this.tone(f, 0.22, 'triangle', 0.08), i * 90);
      });
    }
  }

  const sfx = new SoundFX();

  // ---- Sector Blueprints ----
  const SECTORS = [
    {
      name: 'UPPER VEIN',
      phaseDuration: 6.5,
      tremorsEnabled: false,
      tremorInterval: 0,
      tremorRadius: 96,
      playerStart: { x: 220, y: 360 },
      autoclaves: [
        { x: 470, y: 360, safeMin: 38, safeMax: 74, riseRate: 8.2, progressRate: 22 },
        { x: 810, y: 360, safeMin: 40, safeMax: 76, riseRate: 9.0, progressRate: 22 }
      ],
      barriers: [],
      rocks: [
        { x: 640, y: 230, r: 30 },
        { x: 640, y: 490, r: 30 }
      ],
      exit: { x: 1140, y: 360 }
    },
    {
      name: 'MAGNETIC FAULT',
      phaseDuration: 4.5,
      tremorsEnabled: true,
      tremorInterval: 3.4,
      tremorRadius: 112,
      playerStart: { x: 140, y: 360 },
      autoclaves: [
        { x: 420, y: 210, safeMin: 40, safeMax: 70, riseRate: 11.2, progressRate: 18 },
        { x: 640, y: 500, safeMin: 44, safeMax: 74, riseRate: 11.8, progressRate: 18 },
        { x: 880, y: 210, safeMin: 38, safeMax: 68, riseRate: 11.5, progressRate: 18 }
      ],
      barriers: [
        { x: 270, y: 120, w: 18,  h: 200, color: 'red' },
        { x: 270, y: 400, w: 18,  h: 200, color: 'cyan' },
        { x: 540, y: 270, w: 200, h: 18,  color: 'amber' },
        { x: 632, y: 110, w: 18,  h: 160, color: 'red' },
        { x: 450, y: 410, w: 18,  h: 200, color: 'amber' },
        { x: 810, y: 410, w: 18,  h: 200, color: 'cyan' },
        { x: 990, y: 120, w: 18,  h: 210, color: 'red' },
        { x: 990, y: 410, w: 18,  h: 190, color: 'amber' }
      ],
      exit: { x: 1160, y: 360 },
      rocks: [
        { x: 350, y: 360, r: 26 },
        { x: 640, y: 360, r: 28 },
        { x: 930, y: 360, r: 26 }
      ]
    },
    {
      name: 'PRESSURE OVERLOAD',
      phaseDuration: 3.8,
      tremorsEnabled: true,
      tremorInterval: 2.8,
      tremorRadius: 114,
      timeLimit: 95,
      fluctuationAmp: 9,
      playerStart: { x: 120, y: 360 },
      autoclaves: [
        { x: 380, y: 195, safeMin: 40, safeMax: 68, riseRate: 13.5, progressRate: 17 },
        { x: 380, y: 525, safeMin: 42, safeMax: 70, riseRate: 14.0, progressRate: 17 },
        { x: 890, y: 195, safeMin: 38, safeMax: 66, riseRate: 13.8, progressRate: 17 },
        { x: 890, y: 525, safeMin: 44, safeMax: 72, riseRate: 14.2, progressRate: 17 }
      ],
      barriers: [
        { x: 240, y: 350, w: 190, h: 18,  color: 'red' },
        { x: 520, y: 110, w: 18,  h: 190, color: 'amber' },
        { x: 520, y: 420, w: 18,  h: 190, color: 'cyan' },
        { x: 740, y: 110, w: 18,  h: 190, color: 'cyan' },
        { x: 740, y: 420, w: 18,  h: 190, color: 'red' },
        { x: 540, y: 350, w: 200, h: 18,  color: 'amber' },
        { x: 960, y: 350, w: 130, h: 18,  color: 'cyan' }
      ],
      oreObstacles: [
        { x: 635, y: 200, r: 22, vx: 0, vy: 115, minY: 120, maxY: 600 },
        { x: 635, y: 520, r: 22, vx: 120, vy: 0, minX: 220, maxX: 1020 }
      ],
      exit: { x: 1170, y: 360 }
    },
    {
      name: 'THE BARRIER MAZE',
      phaseDuration: 3.3,
      tremorsEnabled: true,
      tremorInterval: 2.3,
      tremorRadius: 118,
      timeLimit: 100,
      fluctuationAmp: 10,
      playerStart: { x: 100, y: 360 },
      autoclaves: [
        { x: 260, y: 185, safeMin: 40, safeMax: 68, riseRate: 13.8, progressRate: 16 },
        { x: 260, y: 535, safeMin: 42, safeMax: 70, riseRate: 14.0, progressRate: 16 },
        { x: 640, y: 360, safeMin: 44, safeMax: 70, riseRate: 14.6, progressRate: 16 },
        { x: 1000, y: 185, safeMin: 38, safeMax: 66, riseRate: 14.2, progressRate: 16 },
        { x: 1000, y: 535, safeMin: 42, safeMax: 70, riseRate: 14.4, progressRate: 16 }
      ],
      barriers: [
        { x: 180, y: 350, w: 170, h: 18,  color: 'red' },
        { x: 390, y: 90,  w: 18,  h: 220, color: 'cyan' },
        { x: 390, y: 410, w: 18,  h: 220, color: 'amber' },
        { x: 500, y: 215, w: 280, h: 18,  color: 'red' },
        { x: 500, y: 487, w: 280, h: 18,  color: 'cyan' },
        { x: 520, y: 235, w: 18,  h: 120, color: 'amber' },
        { x: 742, y: 365, w: 18,  h: 120, color: 'red' },
        { x: 870, y: 90,  w: 18,  h: 220, color: 'amber' },
        { x: 870, y: 410, w: 18,  h: 220, color: 'cyan' },
        { x: 930, y: 350, w: 160, h: 18,  color: 'amber' }
      ],
      oreObstacles: [
        { x: 460, y: 360, r: 21, vx: 0, vy: 130, minY: 110, maxY: 610 },
        { x: 820, y: 360, r: 21, vx: 0, vy: -130, minY: 110, maxY: 610 },
        { x: 640, y: 150, r: 20, vx: 135, vy: 0, minX: 430, maxX: 850 }
      ],
      exit: { x: 1185, y: 360 }
    },
    {
      name: 'COBALT CORE FINAL MISSION',
      phaseDuration: 3.0,
      tremorsEnabled: true,
      tremorInterval: 2.1,
      tremorRadius: 120,
      timeLimit: 120,
      fluctuationAmp: 12,
      unpredictableFluct: true,
      tremorDamage: 24,
      tremorDisrupt: 22,
      requireSequence: true,
      playerStart: { x: 96, y: 360 },
      autoclaves: [
        { x: 320, y: 195, safeMin: 30, safeMax: 52, riseRate: 13.5, progressRate: 19, seq: 1 },
        { x: 960, y: 195, safeMin: 56, safeMax: 78, riseRate: 14.2, progressRate: 18, seq: 2 },
        { x: 960, y: 525, safeMin: 36, safeMax: 58, riseRate: 14.0, progressRate: 17, seq: 3 },
        { x: 320, y: 525, safeMin: 60, safeMax: 84, riseRate: 14.5, progressRate: 18, seq: 4 },
        { x: 640, y: 145, safeMin: 42, safeMax: 64, riseRate: 14.8, progressRate: 17, seq: 5 },
        { x: 640, y: 360, safeMin: 48, safeMax: 70, riseRate: 15.2, progressRate: 15, seq: 6, isMaster: true }
      ],
      barriers: [
        { x: 210, y: 260, w: 18,  h: 200, color: 'red' },
        { x: 470, y: 100, w: 18,  h: 190, color: 'cyan' },
        { x: 470, y: 430, w: 18,  h: 190, color: 'amber' },
        { x: 792, y: 100, w: 18,  h: 190, color: 'amber' },
        { x: 792, y: 430, w: 18,  h: 190, color: 'red' },
        { x: 520, y: 295, w: 240, h: 18,  color: 'red' },
        { x: 520, y: 407, w: 240, h: 18,  color: 'cyan' },
        { x: 1052, y: 260, w: 18, h: 200, color: 'amber' }
      ],
      oreObstacles: [
        { x: 395, y: 360, r: 20, vx: 0, vy: 140, minY: 110, maxY: 610 },
        { x: 885, y: 360, r: 20, vx: 0, vy: -140, minY: 110, maxY: 610 },
        { x: 640, y: 245, r: 19, vx: 145, vy: 0, minX: 280, maxX: 1000 },
        { x: 640, y: 475, r: 19, vx: -145, vy: 0, minX: 280, maxX: 1000 }
      ],
      exit: { x: 1185, y: 360 }
    }
  ];

  // ---- Game State ----
  let state = 'title'; // 'title' | 'playing' | 'sector_clear' | 'gameover' | 'victory'
  let sectorIdx = 0;
  let score = 0;
  let elapsedTime = 0;
  let phaseIdx = 0;
  let phaseTimer = 0;
  let tremorTimer = 2.0;
  let shakeTime = 0;
  let shakeMag = 0;
  let exitOpen = false;
  let lastTs = 0;

  let player = null;
  let autoclaves = [];
  let barriers = [];
  let rocks = [];
  let tremors = [];
  let oreObstacles = [];
  let particles = [];
  let ambientMotes = [];
  let ventCooldown = 0;
  let sectorTimeLeft = 0;
  let nextSeq = 1;
  let lives = 3;

  const keys = new Set();

  // ---- Input ----
  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    if (!keys.has(code)) {
      keys.add(code);
      if (state === 'playing') {
        if (code === 'Space') triggerJump();
        if (code === 'KeyE') tryCycleNearestValve();
        if (code === 'KeyQ') tryVentBurst();
      }
    }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));

  canvas.addEventListener('pointerdown', (e) => {
    if (state !== 'playing') return;
    sfx.unlock();
    const pos = clientToWorld(e.clientX, e.clientY);
    // Allow clicking directly on a nearby autoclave valve
    for (const ac of autoclaves) {
      if (Math.hypot(pos.x - ac.x, pos.y - ac.y) <= ac.radius + 30) {
        if (Math.hypot(player.x - ac.x, player.y - ac.y) <= 135) {
          cycleValve(ac);
        }
        break;
      }
    }
  });

  titleNextBtn.addEventListener('click', () => {
    sfx.unlock();
    setOverlay('menu');
  });

  menuHomeBtn.addEventListener('click', () => {
    sfx.unlock();
    setOverlay('title');
  });

  startBtn.addEventListener('click', () => {
    sfx.unlock();
    score = 0;
    elapsedTime = 0;
    lives = 3;
    loadSector(0);
    setOverlay('playing');
  });

  nextBtn.addEventListener('click', () => {
    sfx.unlock();
    if (state === 'sector_clear') {
      loadSector(sectorIdx + 1);
      setOverlay('playing');
    } else {
      score = 0;
      elapsedTime = 0;
      lives = 3;
      loadSector(0);
      setOverlay('playing');
    }
  });

  homeBtn.addEventListener('click', () => {
    sfx.unlock();
    howToOverlay.classList.add('hidden');
    setOverlay('title');
  });

  const openHowTo = () => {
    sfx.unlock();
    howToOverlay.classList.remove('hidden');
  };
  howToBtn.addEventListener('click', openHowTo);
  titleHowToBtn.addEventListener('click', openHowTo);
  closeHowToBtn.addEventListener('click', () => {
    howToOverlay.classList.add('hidden');
  });

  muteBtn.addEventListener('click', () => {
    const muted = sfx.toggleMute();
    muteBtn.textContent = muted ? '🔇' : '🔊';
  });

  // ---- Resize ----
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
  }
  window.addEventListener('resize', resize);
  resize();

  function getTransform() {
    const scale = Math.min(canvas.width / WORLD_W, canvas.height / WORLD_H);
    const ox = (canvas.width - WORLD_W * scale) / 2;
    const oy = (canvas.height - WORLD_H * scale) / 2;
    return { scale, ox, oy };
  }

  function clientToWorld(cx, cy) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const { scale, ox, oy } = getTransform();
    return {
      x: (cx * dpr - ox) / scale,
      y: (cy * dpr - oy) / scale
    };
  }

  // ---- Setup ----
  function initAmbient() {
    ambientMotes = [];
    for (let i = 0; i < 42; i++) {
      ambientMotes.push({
        x: Math.random() * WORLD_W,
        y: Math.random() * WORLD_H,
        r: 1 + Math.random() * 2.2,
        vx: (Math.random() - 0.5) * 12,
        vy: -6 - Math.random() * 14,
        alpha: 0.15 + Math.random() * 0.35
      });
    }
  }
  initAmbient();

  function loadSector(idx) {
    sectorIdx = idx;
    const bp = SECTORS[idx];
    phaseIdx = 0;
    phaseTimer = bp.phaseDuration;
    tremorTimer = 1.8;
    exitOpen = false;
    ventCooldown = 0;
    tremors = [];
    particles = [];

    player = {
      x: bp.playerStart.x,
      y: bp.playerStart.y,
      r: 18,
      speed: 255,
      hp: 100,
      maxHp: 100,
      invuln: 0,
      facingX: 1,
      facingY: 0,
      z: 0,
      vz: 0,
      jumping: false
    };

    autoclaves = bp.autoclaves.map((a, i) => ({
      id: i + 1,
      x: a.x,
      y: a.y,
      radius: a.isMaster ? 60 : 46,
      pressure: 26 + Math.random() * 22,
      safeMin: a.safeMin,
      safeMax: a.safeMax,
      riseRate: a.riseRate,
      progressRate: a.progressRate,
      progress: 0,
      valveMode: 'build', // 'build' | 'vent'
      sterilized: false,
      inSafe: false,
      pulse: 0,
      seq: a.seq || null,
      isMaster: !!a.isMaster,
      activated: !bp.requireSequence
    }));

    nextSeq = 1;
    barriers = bp.barriers.map((b) => ({ ...b }));
    rocks = (bp.rocks || []).map((r) => ({ ...r }));
    oreObstacles = (bp.oreObstacles || []).map((o) => ({ ...o }));
    sectorTimeLeft = bp.timeLimit || 0;
    updateHUD();
  }

  function setOverlay(nextState) {
    state = nextState;
    titleOverlay.classList.toggle('hidden', state !== 'title');
    menuOverlay.classList.toggle('hidden', state !== 'menu');
    endOverlay.classList.toggle('hidden', !['sector_clear', 'gameover', 'victory'].includes(state));
    hud.classList.toggle('hidden', state === 'title' || state === 'menu');
    controlsHint.classList.toggle('hidden', state !== 'playing');
  }

  // ---- Mechanics ----
  function triggerJump() {
    if (!player || player.jumping) return;
    player.jumping = true;
    player.vz = 340;
    sfx.tone(240, 0.12, 'triangle', 0.06, 480);
    spawnSteam(player.x, player.y + 8, 5, '#d6b892');
  }

  function tryCycleNearestValve() {
    let best = null;
    let bestDist = 115;
    for (const ac of autoclaves) {
      if (ac.sterilized) continue;
      const d = Math.hypot(player.x - ac.x, player.y - ac.y);
      if (d < bestDist) {
        bestDist = d;
        best = ac;
      }
    }
    if (best) cycleValve(best);
  }

  function cycleValve(ac) {
    if (ac.sterilized) return;
    if (SECTORS[sectorIdx].requireSequence && !ac.activated) {
      if (ac.seq === nextSeq) {
        ac.activated = true;
        nextSeq++;
        ac.pulse = 1.4;
        sfx.phaseShift();
        spawnSteam(ac.x, ac.y, 18, '#00e5ff');
      } else {
        sfx.hurt();
        shake(0.12, 3);
        return;
      }
    }
    ac.valveMode = ac.valveMode === 'build' ? 'vent' : 'build';
    ac.pulse = 1;
    // Small tactile pressure nudge toward safe control
    ac.pressure = Math.max(0, Math.min(100, ac.pressure + (ac.valveMode === 'vent' ? -10 : 8)));
    sfx.valveCycle();
    spawnSteam(ac.x, ac.y, ac.valveMode === 'vent' ? 14 : 6, ac.valveMode === 'vent' ? '#a5f3fc' : '#fde68a');
  }

  function tryVentBurst() {
    if (ventCooldown > 0) return;
    ventCooldown = 3.0;
    sfx.ventBurst();
    spawnSteam(player.x, player.y, 24, '#38bdf8');
    shake(0.18, 5);
    for (const ac of autoclaves) {
      if (ac.sterilized) continue;
      if (Math.hypot(player.x - ac.x, player.y - ac.y) <= 210) {
        ac.pressure = Math.max(10, ac.pressure - 22);
        ac.pulse = 1;
        spawnSteam(ac.x, ac.y, 10, '#e0f2fe');
      }
    }
  }

  function spawnSteam(x, y, count, color = '#dbeafe') {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 115;
      particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: 3 + Math.random() * 6,
        life: 0.45 + Math.random() * 0.45,
        maxLife: 0.9,
        color
      });
    }
  }

  function shake(dur, mag) {
    shakeTime = Math.max(shakeTime, dur);
    shakeMag = Math.max(shakeMag, mag);
  }

  function damagePlayer(amount) {
    if (player.invuln > 0) return;
    player.hp = Math.max(0, player.hp - amount);
    player.invuln = 0.85;
    shake(0.26, 8);
    sfx.hurt();
    spawnSteam(player.x, player.y, 14, '#ff4757');
    if (player.hp <= 0) {
      if (lives > 1) {
        lives--;
        player.hp = player.maxHp;
        player.invuln = 1.6;
        spawnSteam(player.x, player.y, 24, '#38bdf8');
        updateHUD();
      } else {
        lives = 0;
        updateHUD();
        endGame('gameover');
      }
    }
  }

  function spawnTremor() {
    const bp = SECTORS[sectorIdx];
    // Bias near player or an unsterilized autoclave so tremors stay exciting
    const activeAcs = autoclaves.filter(a => !a.sterilized);
    const target = Math.random() < 0.65 || activeAcs.length === 0
      ? { x: player.x, y: player.y }
      : activeAcs[Math.floor(Math.random() * activeAcs.length)];
    const tx = Math.max(110, Math.min(WORLD_W - 110, target.x + (Math.random() - 0.5) * 160));
    const ty = Math.max(110, Math.min(WORLD_H - 110, target.y + (Math.random() - 0.5) * 140));
    tremors.push({
      x: tx,
      y: ty,
      r: bp.tremorRadius,
      warn: 1.45,
      maxWarn: 1.45,
      triggered: false,
      flash: 0.4
    });
    sfx.tremorWarn();
  }

  function endGame(result) {
    endScore.textContent = Math.floor(score);
    endTime.textContent = formatTime(elapsedTime);
    endHp.textContent = `${Math.round(player.hp)}%`;

    if (result === 'sector_clear') {
      sfx.sectorClear();
      endEyebrow.textContent = `SECTOR 0${sectorIdx + 1} // ${SECTORS[sectorIdx].name}`;
      endTitle.textContent = 'SECTOR STERILIZED';
      endDesc.textContent = 'All sealed trays sterilized within safe pressure bands. The cobalt-alloy airlock is open for descent.';
      nextBtn.textContent = 'DESCEND TO NEXT SECTOR';
    } else if (result === 'victory') {
      sfx.sectorClear();
      endEyebrow.textContent = 'DEEP-CRUST CORE SECURED';
      endTitle.textContent = 'EXPEDITION COMPLETE';
      endDesc.textContent = 'Every autoclave array across the deep-crust cobalt mines is sterilized. Outstanding cycle control!';
      nextBtn.textContent = 'PLAY AGAIN';
    } else {
      endEyebrow.textContent = 'CONTAINMENT BREACH';
      endTitle.textContent = 'SUIT INTEGRITY LOST';
      endDesc.textContent = 'Magnetic pre-tremors or barrier surges breached your insulated suit. Reset valves and try again.';
      nextBtn.textContent = 'RETRY SECTOR 01';
    }
    setOverlay(result);
  }

  // ---- Collision Helpers ----
  function circleRectCollide(cx, cy, r, rect) {
    const nx = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
    const ny = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
    const dx = cx - nx;
    const dy = cy - ny;
    return (dx * dx + dy * dy) < (r * r);
  }

  function resolveCircleRect(ent, rect) {
    const nx = Math.max(rect.x, Math.min(ent.x, rect.x + rect.w));
    const ny = Math.max(rect.y, Math.min(ent.y, rect.y + rect.h));
    const dx = ent.x - nx;
    const dy = ent.y - ny;
    const dist = Math.hypot(dx, dy);
    if (dist < ent.r && dist > 0.0001) {
      const push = ent.r - dist;
      ent.x += (dx / dist) * push;
      ent.y += (dy / dist) * push;
    } else if (dist === 0) {
      ent.x -= ent.r;
    }
  }

  // ---- Update ----
  function update(dt) {
    // Ambient motes always drift
    for (const m of ambientMotes) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.y < 0) { m.y = WORLD_H; m.x = Math.random() * WORLD_W; }
      if (m.x < 0) m.x = WORLD_W;
      if (m.x > WORLD_W) m.x = 0;
    }

    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);

    if (state !== 'playing') return;

    const bp = SECTORS[sectorIdx];
    elapsedTime += dt;
    if (bp.timeLimit) {
      sectorTimeLeft = Math.max(0, sectorTimeLeft - dt);
      if (sectorTimeLeft <= 0) {
        endGame('gameover');
        return;
      }
    }
    if (player.invuln > 0) player.invuln = Math.max(0, player.invuln - dt);
    if (ventCooldown > 0) ventCooldown = Math.max(0, ventCooldown - dt);

    // Phase Cycle (Red -> Amber -> Cyan)
    phaseTimer -= dt;
    if (phaseTimer <= 0) {
      phaseIdx = (phaseIdx + 1) % PHASES.length;
      phaseTimer = bp.phaseDuration;
      sfx.phaseShift();
    }
    const activePhase = PHASES[phaseIdx];

    // Player Movement
    let ix = 0, iy = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) iy -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) iy += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
    if (ix !== 0 || iy !== 0) {
      const len = Math.hypot(ix, iy);
      ix /= len; iy /= len;
      player.x += ix * player.speed * dt;
      player.y += iy * player.speed * dt;
      player.facingX = ix;
      player.facingY = iy;
    }

    // Jump arc physics & landing on valve blocks
    if (player.jumping) {
      player.vz -= 980 * dt;
      player.z += player.vz * dt;
      if (player.z <= 0) {
        player.z = 0;
        player.vz = 0;
        player.jumping = false;
        spawnSteam(player.x, player.y + 10, 7, '#d6b892');
        tryCycleNearestValve();
      }
    }

    // World bounds (inside bulkhead walls)
    const pad = 42;
    player.x = Math.max(pad + player.r, Math.min(WORLD_W - pad - player.r, player.x));
    player.y = Math.max(pad + player.r, Math.min(WORLD_H - pad - player.r, player.y));

    // Rockfall Boulder Obstacles collision
    for (const rk of rocks) {
      const dx = player.x - rk.x;
      const dy = player.y - rk.y;
      const dist = Math.hypot(dx, dy);
      const minDist = player.r + rk.r;
      if (dist < minDist && dist > 0.001) {
        const push = minDist - dist;
        player.x += (dx / dist) * push;
        player.y += (dy / dist) * push;
      }
    }

    // Active Barriers Collision
    for (const b of barriers) {
      if (b.color === activePhase && circleRectCollide(player.x, player.y, player.r, b)) {
        resolveCircleRect(player, b);
        damagePlayer(10);
      }
    }

    // Autoclave solid collision + Pressure simulation
    let sterilizedCount = 0;
    for (const ac of autoclaves) {
      if (ac.pulse > 0) ac.pulse = Math.max(0, ac.pulse - dt * 2.5);

      const dx = player.x - ac.x;
      const dy = player.y - ac.y;
      const dist = Math.hypot(dx, dy);
      const minDist = player.r + ac.radius;
      if (dist < minDist && dist > 0.001) {
        const push = minDist - dist;
        player.x += (dx / dist) * push;
        player.y += (dy / dist) * push;
      }

      if (ac.sterilized) {
        sterilizedCount++;
        continue;
      }

      // Pressure changes according to valve mode + optional fast/unpredictable fluctuation
      let fluct = bp.fluctuationAmp ? Math.sin(elapsedTime * 2.4 + ac.id * 1.7) * bp.fluctuationAmp : 0;
      if (bp.unpredictableFluct && Math.random() < 0.035) {
        fluct += (Math.random() - 0.5) * 42;
      }
      if (ac.valveMode === 'build') {
        ac.pressure += (ac.riseRate + fluct) * dt;
      } else {
        ac.pressure -= (ac.riseRate * 1.45 - fluct * 0.5) * dt;
      }
      ac.pressure = Math.max(0, Math.min(100, ac.pressure));

      // Overpressure steam blowout meltdown (Tower-Defense / Maintenance Strategy)
      if (ac.pressure >= 100) {
        ac.pressure = 55;
        ac.valveMode = 'vent';
        ac.progress = Math.max(0, ac.progress - 18);
        ac.pulse = 1.6;
        spawnSteam(ac.x, ac.y, 28, '#ff4757');
        sfx.tremorHit();
        shake(0.35, 10);
        damagePlayer(25);
      } else if (ac.pressure >= 86 && Math.random() < 0.3) {
        spawnSteam(ac.x, ac.y, 1, '#ff6b6b');
      }

      ac.inSafe = ac.pressure >= ac.safeMin && ac.pressure <= ac.safeMax;
      if (ac.inSafe) {
        ac.progress = Math.min(100, ac.progress + ac.progressRate * dt);
        score += 12 * dt;
        if (Math.random() < 0.14) spawnSteam(ac.x, ac.y - 16, 1, '#22d3a6');
        if (ac.progress >= 100) {
          ac.sterilized = true;
          ac.pulse = 1.4;
          score += 250;
          sfx.sterilized();
          spawnSteam(ac.x, ac.y, 26, '#22d3a6');
          sterilizedCount++;
        }
      } else if (ac.pressure > 88 || ac.pressure < 10) {
        ac.progress = Math.max(0, ac.progress - 5.5 * dt);
      }
    }

    // Check Airlock Exit
    if (sterilizedCount === autoclaves.length && !exitOpen) {
      exitOpen = true;
      sfx.sectorClear();
      for (const ac of autoclaves) {
        spawnSteam(ac.x, ac.y, 16, '#22d3a6');
      }
      shake(0.28, 6);
    }
    if (exitOpen) {
      const ex = bp.exit;
      if (Math.hypot(player.x - ex.x, player.y - ex.y) <= 44) {
        score += 500 + Math.round(player.hp * 2);
        if (sectorIdx + 1 < SECTORS.length) {
          endGame('sector_clear');
        } else {
          endGame('victory');
        }
        return;
      }
    }

    // Magnetic Pre-Tremors (disabled in Level 1)
    if (bp.tremorsEnabled) {
      tremorTimer -= dt;
      if (tremorTimer <= 0) {
        spawnTremor();
        tremorTimer = bp.tremorInterval * (0.85 + Math.random() * 0.35);
      }
      for (let i = tremors.length - 1; i >= 0; i--) {
        const t = tremors[i];
        if (!t.triggered) {
          t.warn -= dt;
          if (t.warn <= 0) {
            t.triggered = true;
            sfx.tremorHit();
            shake(0.32, 9);
            spawnSteam(t.x, t.y, 18, '#b366ff');
            if (Math.hypot(player.x - t.x, player.y - t.y) <= t.r + player.r * 0.4) {
              damagePlayer(bp.tremorDamage || 18);
            }
            // Magnetic tremors disrupt nearby autoclave machinery
            for (const ac of autoclaves) {
              if (ac.sterilized) continue;
              if (Math.hypot(ac.x - t.x, ac.y - t.y) <= t.r + ac.radius + 16) {
                ac.pressure = Math.min(100, Math.max(0, ac.pressure + (bp.tremorDisrupt || 16)));
                ac.pulse = 1;
                spawnSteam(ac.x, ac.y, 10, '#c084fc');
              }
            }
          }
        } else {
          t.flash -= dt;
          if (t.flash <= 0) tremors.splice(i, 1);
        }
      }
    }

    // Moving Magnetic Ore Obstacles (Level 3)
    for (const o of oreObstacles) {
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      if (o.minX !== undefined && (o.x <= o.minX || o.x >= o.maxX)) o.vx *= -1;
      if (o.minY !== undefined && (o.y <= o.minY || o.y >= o.maxY)) o.vy *= -1;
      const dist = Math.hypot(player.x - o.x, player.y - o.y);
      if (dist < player.r + o.r) {
        damagePlayer(14);
        if (dist > 0.001) {
          const push = player.r + o.r - dist;
          player.x += ((player.x - o.x) / dist) * push;
          player.y += ((player.y - o.y) / dist) * push;
        }
      }
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    updateHUD();
  }

  function updateHUD() {
    const bp = SECTORS[sectorIdx];
    const done = autoclaves.filter(a => a.sterilized).length;
    sectorVal.textContent = `${sectorIdx + 1} / ${SECTORS.length}`;
    traysVal.textContent = `${done} / ${autoclaves.length}`;
    hpVal.textContent = Math.round(player ? player.hp : 100);
    hpBar.style.width = `${player ? Math.max(0, player.hp) : 100}%`;
    if (livesContainer) {
      const btns = livesContainer.querySelectorAll('.life-btn');
      btns.forEach((b, i) => b.classList.toggle('active', i < lives));
    }
    scoreVal.textContent = Math.floor(score);
    timeVal.textContent = bp.timeLimit ? formatTime(sectorTimeLeft) : formatTime(elapsedTime);
    timeVal.style.color = (bp.timeLimit && sectorTimeLeft <= 20) ? '#ff4757' : '#ffffff';

    const pKey = PHASES[phaseIdx];
    const meta = PHASE_META[pKey];
    if (barriers.length === 0) {
      phaseBadge.className = 'phase-badge phase-cyan';
      phaseLabel.textContent = 'SAFE MODE';
      phaseProgress.style.width = '100%';
    } else {
      phaseBadge.className = `phase-badge ${meta.cls}`;
      phaseLabel.textContent = meta.label;
      phaseProgress.style.width = `${Math.max(0, (phaseTimer / bp.phaseDuration) * 100)}%`;
    }
  }

  function formatTime(sec) {
    const s = Math.floor(sec);
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  // ---- Render ----
  function render() {
    ctx.fillStyle = '#060c14';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const { scale, ox, oy } = getTransform();
    ctx.save();
    let sx = 0, sy = 0;
    if (shakeTime > 0) {
      sx = (Math.random() - 0.5) * shakeMag * 2;
      sy = (Math.random() - 0.5) * shakeMag * 2;
    }
    ctx.translate(ox + sx, oy + sy);
    ctx.scale(scale, scale);

    drawMineFloor();
    drawBulkheadWalls();
    drawLevel1Banner();
    drawExitAirlock();
    drawTremors();
    drawRocks();
    drawOreObstacles();
    drawBarriers();
    drawAutoclaves();
    if (player) drawPlayer();
    drawParticles();
    drawAmbientMotes();

    ctx.restore();
  }

  function drawMineFloor() {
    // Deep subterranean basalt cavern stone base
    const grad = ctx.createRadialGradient(WORLD_W / 2, WORLD_H / 2, 120, WORLD_W / 2, WORLD_H / 2, 820);
    grad.addColorStop(0, '#1e2028');
    grad.addColorStop(0.6, '#14161d');
    grad.addColorStop(1, '#0b0c10');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);

    // Subtle rock floor strata / cracks
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
    ctx.lineWidth = 2;
    for (let x = 60; x < WORLD_W; x += 96) {
      ctx.beginPath();
      ctx.moveTo(x, 40);
      ctx.lineTo(x + 28, 220);
      ctx.lineTo(x - 18, 460);
      ctx.lineTo(x + 20, WORLD_H - 40);
      ctx.stroke();
    }

    // Steel mine cart rail tracks across the cavern floor
    const railY = WORLD_H / 2;
    ctx.fillStyle = 'rgba(92, 64, 42, 0.45)'; // wooden sleepers
    for (let x = 55; x < WORLD_W - 55; x += 38) {
      ctx.fillRect(x, railY - 34, 10, 68);
    }
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)'; // steel rails
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(40, railY - 22); ctx.lineTo(WORLD_W - 40, railY - 22);
    ctx.moveTo(40, railY + 22); ctx.lineTo(WORLD_W - 40, railY + 22);
    ctx.stroke();

    // Warm overhead mine work-light pools
    const lamps = [[240, 240], [640, 180], [1040, 240], [240, 480], [640, 540], [1040, 480]];
    for (const [lx, ly] of lamps) {
      const lg = ctx.createRadialGradient(lx, ly, 8, lx, ly, 165);
      lg.addColorStop(0, 'rgba(255, 196, 92, 0.09)');
      lg.addColorStop(1, 'rgba(255, 196, 92, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.arc(lx, ly, 165, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glowing raw cobalt ore crystal clusters near cavern corners
    const clusters = [[95, 95], [1185, 95], [95, 625], [1185, 625]];
    for (const [cx, cy] of clusters) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.65)';
      ctx.lineWidth = 1.5;
      for (const [ox, oy, s] of [[-12, 4, 10], [0, -8, 13], [14, 6, 9]]) {
        ctx.beginPath();
        ctx.moveTo(ox, oy - s);
        ctx.lineTo(ox + s * 0.7, oy);
        ctx.lineTo(ox, oy + s * 0.7);
        ctx.lineTo(ox - s * 0.7, oy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawBulkheadWalls() {
    const t = 40;
    // Rough dark rock wall perimeter
    ctx.fillStyle = '#17151a';
    ctx.fillRect(0, 0, WORLD_W, t);
    ctx.fillRect(0, WORLD_H - t, WORLD_W, t);
    ctx.fillRect(0, 0, t, WORLD_H);
    ctx.fillRect(WORLD_W - t, 0, t, WORLD_H);

    // Timber mine support beams along top and bottom walls
    ctx.fillStyle = '#4a3222';
    ctx.strokeStyle = '#2d1d12';
    ctx.lineWidth = 2;
    for (let x = 90; x < WORLD_W - 70; x += 140) {
      ctx.fillRect(x, 0, 26, t + 4);
      ctx.strokeRect(x, 0, 26, t + 4);
      ctx.fillRect(x, WORLD_H - t - 4, 26, t + 4);
      ctx.strokeRect(x, WORLD_H - t - 4, 26, t + 4);
    }

    // Steel retaining edge & warm hazard border
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(t, t, WORLD_W - t * 2, WORLD_H - t * 2);
  }

  function drawLevel1Banner() {
    ctx.save();
    ctx.textAlign = 'center';
    if (sectorIdx === 0) {
      ctx.fillStyle = 'rgba(148, 197, 255, 0.72)';
      ctx.font = 'bold 12px Segoe UI, sans-serif';
      ctx.fillText('LEVEL 1  //  TWO-NODE AUTOCLAVE  •  NO BARRIERS OR TREMORS', WORLD_W / 2, 74);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.7)';
      ctx.font = '12px Segoe UI, sans-serif';
      ctx.fillText('Approach each node and press [E] / [Space] to cycle steam valves inside the green safe pressure band', WORLD_W / 2, WORLD_H - 64);

      // Connecting steam conduit between the two autoclave nodes
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(470, 360);
      ctx.lineTo(810, 360);
      ctx.stroke();
    } else if (sectorIdx === 1) {
      ctx.fillStyle = 'rgba(192, 132, 252, 0.8)';
      ctx.font = 'bold 12px Segoe UI, sans-serif';
      ctx.fillText('LEVEL 2  //  THREE-NODE ARRAY  •  RED / AMBER / CYAN BARRIERS  •  MAGNETIC TREMORS', WORLD_W / 2, 74);

      // Interconnecting steam conduits forming a 3-node triangle
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(420, 210);
      ctx.lineTo(880, 210);
      ctx.lineTo(640, 500);
      ctx.closePath();
      ctx.stroke();
    } else if (sectorIdx === 2) {
      ctx.fillStyle = 'rgba(255, 138, 148, 0.88)';
      ctx.font = 'bold 12px Segoe UI, sans-serif';
      ctx.fillText('LEVEL 3: PRESSURE OVERLOAD  //  FOUR-NODE ARRAY  •  MOVING MAG-ORE  •  TIMED STERILIZATION', WORLD_W / 2, 74);

      // Interconnecting steam conduits forming a 4-node square + cross
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.2)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(380, 195);
      ctx.lineTo(890, 195);
      ctx.lineTo(890, 525);
      ctx.lineTo(380, 525);
      ctx.closePath();
      ctx.moveTo(380, 195);
      ctx.lineTo(890, 525);
      ctx.moveTo(890, 195);
      ctx.lineTo(380, 525);
      ctx.stroke();
    } else if (sectorIdx === 3) {
      ctx.fillStyle = 'rgba(255, 196, 87, 0.88)';
      ctx.font = 'bold 12px Segoe UI, sans-serif';
      ctx.fillText('LEVEL 4: THE BARRIER MAZE  //  FIND SAFE ROUTES  •  TIMED STERILIZATION  •  AVOID HAZARDS', WORLD_W / 2, 74);

      // Interconnecting steam pipelines linking all 5 autoclave nodes
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.2)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(260, 185); ctx.lineTo(1000, 185);
      ctx.lineTo(1000, 535); ctx.lineTo(260, 535); ctx.closePath();
      ctx.moveTo(260, 185); ctx.lineTo(640, 360);
      ctx.moveTo(260, 535); ctx.lineTo(640, 360);
      ctx.moveTo(1000, 185); ctx.lineTo(640, 360);
      ctx.moveTo(1000, 535); ctx.lineTo(640, 360);
      ctx.stroke();
    } else if (sectorIdx === 4) {
      ctx.fillStyle = exitOpen ? 'rgba(34, 211, 166, 0.95)' : 'rgba(0, 229, 255, 0.92)';
      ctx.font = 'bold 12px Segoe UI, sans-serif';
      ctx.fillText(
        exitOpen
          ? 'AUTOCLAVE SYSTEM STABILIZED  //  PROCEED TO AIRLOCK TO COMPLETE FINAL MISSION'
          : 'LEVEL 5: COBALT CORE FINAL MISSION  //  ACTIVATE #1 → #5 → MASTER  •  STABILIZE SYSTEM',
        WORLD_W / 2,
        74
      );

      // Conduits connecting all 5 satellite nodes to the Central Cobalt Master Autoclave
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.25)';
      ctx.lineWidth = 7;
      ctx.beginPath();
      const hubs = [[320, 195], [960, 195], [960, 525], [320, 525], [640, 145]];
      for (const [hx, hy] of hubs) {
        ctx.moveTo(hx, hy);
        ctx.lineTo(640, 360);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawRocks() {
    for (const rk of rocks) {
      ctx.save();
      ctx.translate(rk.x, rk.y);
      ctx.beginPath();
      ctx.arc(0, 0, rk.r, 0, Math.PI * 2);
      ctx.fillStyle = '#3b332c';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#6b5b4b';
      ctx.stroke();
      ctx.fillStyle = '#9c8670';
      ctx.beginPath();
      ctx.arc(-rk.r * 0.25, -rk.r * 0.25, rk.r * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawOreObstacles() {
    for (const o of oreObstacles) {
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.beginPath();
      ctx.arc(0, 0, o.r, 0, Math.PI * 2);
      ctx.fillStyle = '#3b1d5e';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#c084fc';
      ctx.shadowColor = '#b366ff';
      ctx.shadowBlur = 16;
      ctx.stroke();
      ctx.shadowBlur = 0;

      ctx.fillStyle = '#f3e8ff';
      ctx.font = 'bold 9px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('MAG', 0, 0);
      ctx.restore();
    }
  }

  function drawExitAirlock() {
    const ex = SECTORS[sectorIdx].exit;
    ctx.save();
    ctx.translate(ex.x, ex.y);
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.fillStyle = exitOpen ? 'rgba(34, 211, 166, 0.22)' : 'rgba(51, 65, 85, 0.35)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = exitOpen ? '#22d3a6' : '#475569';
    if (exitOpen) {
      ctx.shadowColor = '#22d3a6';
      ctx.shadowBlur = 18;
    }
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.fillStyle = exitOpen ? '#99f6e4' : '#94a3b8';
    ctx.font = 'bold 11px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(exitOpen ? 'AIRLOCK OPEN' : 'LOCKED', 0, 0);
    ctx.restore();
  }

  function drawBarriers() {
    const activePhase = PHASES[phaseIdx];
    for (const b of barriers) {
      const meta = PHASE_META[b.color];
      const active = b.color === activePhase;
      ctx.save();
      if (active) {
        ctx.shadowColor = meta.color;
        ctx.shadowBlur = 20;
        ctx.fillStyle = meta.color;
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        if (b.w > b.h) ctx.fillRect(b.x + 2, b.y + b.h / 2 - 2, b.w - 4, 4);
        else ctx.fillRect(b.x + b.w / 2 - 2, b.y + 2, 4, b.h - 4);
      } else {
        ctx.strokeStyle = meta.glow;
        ctx.setLineDash([8, 8]);
        ctx.lineWidth = 2;
        ctx.strokeRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
        ctx.setLineDash([]);
      }
      ctx.restore();
    }
  }

  function drawTremors() {
    for (const t of tremors) {
      ctx.save();
      ctx.translate(t.x, t.y);
      if (!t.triggered) {
        const pct = 1 - Math.max(0, t.warn / t.maxWarn);
        // Outer warning zone
        ctx.beginPath();
        ctx.arc(0, 0, t.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(179, 102, 255, ${0.08 + pct * 0.16})`;
        ctx.fill();
        ctx.strokeStyle = '#b366ff';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 6]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Contracting magnetic ring
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(4, t.r * (1 - pct)), 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(216, 180, 254, ${0.5 + pct * 0.5})`;
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.fillStyle = '#e9d5ff';
        ctx.font = 'bold 10px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('MAG TREMOR', 0, 4);
      } else {
        const a = Math.max(0, t.flash / 0.4);
        ctx.beginPath();
        ctx.arc(0, 0, t.r * 1.08, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(192, 132, 252, ${a * 0.55})`;
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawAutoclaves() {
    for (const ac of autoclaves) {
      ctx.save();
      ctx.translate(ac.x, ac.y);

      // Safe zone indicator glow ring
      if (!ac.sterilized && ac.inSafe) {
        ctx.beginPath();
        ctx.arc(0, 0, ac.radius + 9 + Math.sin(elapsedTime * 8) * 2, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(34, 211, 166, 0.7)';
        ctx.lineWidth = 4;
        ctx.stroke();
      }

      // Outer cobalt-alloy chassis
      ctx.beginPath();
      ctx.arc(0, 0, ac.radius + ac.pulse * 5, 0, Math.PI * 2);
      ctx.fillStyle = ac.sterilized ? '#0e2d2c' : (ac.isMaster ? '#0b223f' : '#162740');
      ctx.fill();
      ctx.lineWidth = ac.isMaster ? 5 : 4;
      ctx.strokeStyle = ac.sterilized ? '#22d3a6' : (ac.isMaster ? '#00e5ff' : (ac.activated ? '#3b82f6' : '#64748b'));
      ctx.stroke();

      // Sterilization progress arc around rim
      if (ac.progress > 0) {
        ctx.beginPath();
        ctx.arc(0, 0, ac.radius + 2, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * (ac.progress / 100)));
        ctx.strokeStyle = ac.sterilized ? '#22d3a6' : '#38bdf8';
        ctx.lineWidth = 5;
        ctx.stroke();
      }

      // Sealed tray graphic inside
      ctx.fillStyle = ac.sterilized ? '#22d3a6' : '#94a3b8';
      ctx.fillRect(-16, -12, 32, 24);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2;
      ctx.strokeRect(-16, -12, 32, 24);

      // Valve state indicator badge
      ctx.font = 'bold 10px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = ac.sterilized ? '#052e2b' : '#0f172a';
      ctx.fillText(ac.sterilized ? 'CLEAN' : (ac.valveMode === 'vent' ? 'VENT' : 'RISE'), 0, 0);

      // Pressure bar directly above autoclave
      if (!ac.sterilized) {
        const bw = 92;
        const bh = 10;
        const bx = -bw / 2;
        const by = -ac.radius - 22;

        ctx.fillStyle = 'rgba(6, 12, 20, 0.9)';
        ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);

        // Safe pressure band
        ctx.fillStyle = 'rgba(34, 211, 166, 0.45)';
        ctx.fillRect(bx + (ac.safeMin / 100) * bw, by, ((ac.safeMax - ac.safeMin) / 100) * bw, bh);

        // Current pressure needle/marker
        const px = bx + (ac.pressure / 100) * bw;
        ctx.fillStyle = ac.inSafe ? '#22d3a6' : (ac.pressure > ac.safeMax ? '#ff4757' : '#ffb020');
        ctx.fillRect(px - 2.5, by - 3, 5, bh + 6);

        // Prompt when player is close
        if (player && Math.hypot(player.x - ac.x, player.y - ac.y) <= ac.radius + 70) {
          ctx.fillStyle = ac.activated ? '#e0f2fe' : (ac.seq === nextSeq ? '#00e5ff' : '#fca5a5');
          ctx.font = 'bold 11px Segoe UI, sans-serif';
          const txt = ac.activated
            ? '[E] CYCLE VALVE'
            : (ac.seq === nextSeq ? `[E] ACTIVATE #${ac.seq}` : `LOCKED (NEED #${nextSeq})`);
          ctx.fillText(txt, 0, ac.radius + 18);
        }
        // Sequence badge & tray pressure requirement for Level 5
        if (ac.seq !== null && !ac.sterilized) {
          ctx.fillStyle = ac.activated ? '#22d3a6' : (ac.seq === nextSeq ? '#00e5ff' : '#94a3b8');
          ctx.font = 'bold 11px Segoe UI, sans-serif';
          const tag = ac.isMaster ? 'MASTER' : `#${ac.seq}`;
          ctx.fillText(`${tag} (${ac.safeMin}-${ac.safeMax})`, 0, -ac.radius - 32);
        }
      }

      ctx.restore();
    }
  }

  function drawPlayer() {
    ctx.save();
    ctx.translate(player.x, player.y);

    // Ground shadow scales down while jumping
    const shadowScale = Math.max(0.45, 1 - (player.z || 0) / 140);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(0, 12, 16 * shadowScale, 8 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Elevate engineer vertically when jumping
    ctx.translate(0, -(player.z || 0));

    if (player.invuln > 0 && Math.floor(player.invuln * 14) % 2 === 0) {
      ctx.globalAlpha = 0.5;
    }

    const angle = Math.atan2(player.facingY, player.facingX);
    ctx.rotate(angle);

    // Headlamp light cone illuminating the mine floor ahead
    const beam = ctx.createRadialGradient(14, 0, 4, 14, 0, 125);
    beam.addColorStop(0, 'rgba(255, 240, 175, 0.34)');
    beam.addColorStop(1, 'rgba(255, 240, 175, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.arc(10, 0, 125, -0.45, 0.45);
    ctx.closePath();
    ctx.fill();

    // Equipment backpack / oxygen canister
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.fillRect(-19, -10, 10, 20);
    ctx.strokeRect(-19, -10, 10, 20);

    // Shoulders & high-vis safety vest
    ctx.beginPath();
    ctx.ellipse(-1, 0, 14, 18, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#ea580c';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#1e293b';
    ctx.stroke();

    // Reflective vest stripes
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-6, -15, 4, 30);

    // Yellow industrial engineer hard hat
    ctx.beginPath();
    ctx.arc(3, 0, 12, 0, Math.PI * 2);
    ctx.fillStyle = '#facc15';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#854d0e';
    ctx.stroke();

    // Hard hat headlamp
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#fde047';
    ctx.shadowBlur = 10;
    ctx.fillRect(12, -4, 5, 8);
    ctx.shadowBlur = 0;

    ctx.restore();
  }

  function drawParticles() {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawAmbientMotes() {
    ctx.fillStyle = '#7dd3fc';
    for (const m of ambientMotes) {
      ctx.globalAlpha = m.alpha;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // ---- Main Loop ----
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
