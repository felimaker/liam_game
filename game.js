import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { sound } from './audio.js';
import { db, DEFAULT_CHARACTER } from './storageDB.js';
import { WORLD_THEMES, getThemeById } from './themes20.js';
import { generateWorldPuzzles } from './mathEngine.js';
import { buildThemedWorld } from './levels.js';
import {
  HERO_PRESETS,
  TOOL_DEFS,
  createBlockyCharacter,
  createFirstPersonArms
} from './character.js';

/**
 * game.js
 * Motor 3D de LIAM ONE:
 *  - Selector dual: 1ra Persona (Bracitos 3D) vs 3ra Persona (Cámara Orbital)
 *  - Taller de Héroe 3D en vivo con nombre de avatar editable
 *  - 20 Mundos temáticos de 10 secciones cerradas y 21 retos matemáticos
 *  - Combate con herramientas, vida por corazones y guardado en el navegador
 */

const PLAYER_RADIUS = 0.42;
const PLAYER_HEIGHT = 1.85;
const EYE_HEIGHT = 1.62;
const GRAVITY = 28.0;
const INTERACT_DISTANCE = 3.8;
const TOTAL_PROBLEMS_PER_WORLD = 21;
const MAX_STAT_POINTS = 8;

const TOOL_ORDER = ['sword', 'pistol', 'spear', 'pickaxe', 'key'];

// ============================================================================
// ESTADO GLOBAL
// ============================================================================
let gameState = 'MENU';
let currentWorldId = 1;
let currentTheme = WORLD_THEMES[0];
let characterConfig = structuredClone(DEFAULT_CHARACTER);

let scene, camera, renderer, controls;
let world = null;
let puzzles = null;

let playerChar = null;
let fpArms = null;

let studioScene, studioCamera, studioRenderer, studioChar;
let studioOpen = false;

const playerPos = new THREE.Vector3(0, 2, 5.5);
const playerVel = new THREE.Vector3(0, 0, 0);
let onGround = false;
let currentSpawn = new THREE.Vector3(0, 2, 5.5);

let maxHearts = 5;
let moveSpeed = 9.0;
let jumpSpeed = 11.8;
let weaponDamageBonus = 0;

let hearts = 5;
let invulnTimer = 0;
let attackTimer = 0;
let attackCooldown = 0;
const unlockedTools = new Set();
let equippedTool = null;
const projectiles = [];

const keys = { forward: false, backward: false, left: false, right: false };

let currentSection = 1;
let problemsSolved = 0;
let monstersDefeated = 0;
let elapsedSeconds = 0;
let fallsCount = 0;

let activeKeypadConfig = null;
let activeInteractable = null;
let keypadInput = '';
let confettiParticles = [];

// ============================================================================
// ELEMENTOS DEL DOM
// ============================================================================
const container = document.getElementById('game-container');
const hud = document.getElementById('hud');
const damageFlash = document.getElementById('damage-flash');
const hudAvatarName = document.getElementById('hud-avatar-name');
const hudWorldIcon = document.getElementById('hud-world-icon');
const hudWorldName = document.getElementById('hud-world-name');
const hudSection = document.getElementById('hud-section');
const hudProblems = document.getElementById('hud-problems');
const hudTimer = document.getElementById('hud-timer');
const hudHearts = document.getElementById('hud-hearts');
const crosshair = document.getElementById('crosshair');
const interactPrompt = document.getElementById('interact-prompt');
const interactText = document.getElementById('interact-text');
const toastBanner = document.getElementById('toast-banner');
const hotbarSlotsEl = document.getElementById('hotbar-slots');

const inputAvatarName = document.getElementById('input-avatar-name');
const studioAvatarName = document.getElementById('studio-avatar-name');

const startScreen = document.getElementById('start-screen');
const studioModal = document.getElementById('character-studio-modal');
const worldMapModal = document.getElementById('world-map-modal');
const pauseScreen = document.getElementById('pause-screen');
const victoryScreen = document.getElementById('victory-screen');
const keypadModal = document.getElementById('keypad-modal');
const keypadBox = document.getElementById('keypad-box');
const keypadTitle = document.getElementById('keypad-title');
const keypadRewardBadge = document.getElementById('keypad-reward-badge');
const keypadQuestion = document.getElementById('keypad-question');
const keypadInputDisplay = document.getElementById('keypad-input-display');

// ============================================================================
// INICIALIZACIÓN THREE.JS
// ============================================================================
function createSkyGradientTexture(topHex, bottomHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 2;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, topHex);
  grad.addColorStop(1, bottomHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 2, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function initThree() {
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 280);
  scene.add(camera);

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x334155, 0.85);
  hemiLight.position.set(0, 50, 0);
  scene.add(hemiLight);

  const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.35);
  dirLight.position.set(35, 70, 25);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 2048;
  dirLight.shadow.mapSize.height = 2048;
  dirLight.shadow.camera.near = 1;
  dirLight.shadow.camera.far = 260;
  const d = 80;
  dirLight.shadow.camera.left = -d;
  dirLight.shadow.camera.right = d;
  dirLight.shadow.camera.top = d;
  dirLight.shadow.camera.bottom = -d;
  scene.add(dirLight);

  controls = new PointerLockControls(camera, renderer.domElement);
  setupPointerLockEvents();

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

function applyThemeAtmosphere(theme) {
  scene.background = createSkyGradientTexture(theme.skyTop, theme.skyBottom);
  scene.fog = new THREE.Fog(theme.fogColor, 40, 175);
}

// ============================================================================
// TALLER DE HÉROE 3D
// ============================================================================
function initStudioPreview() {
  const canvas = document.getElementById('studio-preview-canvas');
  studioScene = new THREE.Scene();
  studioCamera = new THREE.PerspectiveCamera(45, 320 / 256, 0.1, 50);
  studioCamera.position.set(0, 1.4, 3.6);
  studioCamera.lookAt(0, 1.0, 0);

  studioRenderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  studioRenderer.setSize(320, 256);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x334155, 1.1);
  studioScene.add(hemi);
  const dir = new THREE.DirectionalLight(0xffffff, 1.2);
  dir.position.set(2, 4, 3);
  studioScene.add(dir);

  refreshStudioCharacter();
}

function refreshStudioCharacter() {
  if (!studioScene) return;
  if (studioChar) studioScene.remove(studioChar.mesh);
  studioChar = createBlockyCharacter(characterConfig);
  studioChar.setTool('sword');
  studioScene.add(studioChar.mesh);
}

function renderStudioControls() {
  studioAvatarName.value = characterConfig.avatarName || 'Liam';

  const presetsEl = document.getElementById('studio-presets');
  presetsEl.innerHTML = '';
  Object.values(HERO_PRESETS).forEach((p) => {
    const btn = document.createElement('button');
    btn.className = 'p-1.5 rounded-xl border border-slate-600 bg-slate-900 hover:border-yellow-400 flex flex-col items-center cursor-pointer';
    btn.innerHTML = `<span class="text-xl">${p.icon}</span><span class="text-[9px] font-bold truncate w-full text-center">${p.name.split(' ')[0]}</span>`;
    btn.addEventListener('click', () => {
      sound.beep();
      characterConfig = {
        ...characterConfig,
        bodyStyle: p.bodyStyle,
        skinColor: p.skinColor,
        shirtColor: p.shirtColor,
        pantsColor: p.pantsColor,
        hairColor: p.hairColor,
        hat: p.hat,
        back: p.back
      };
      refreshStudioCharacter();
      renderStudioControls();
    });
    presetsEl.appendChild(btn);
  });

  const btnCubico = document.getElementById('studio-body-cubico');
  const btnClasico = document.getElementById('studio-body-clasico');
  btnCubico.className = `py-2 px-3 rounded-xl border-2 font-bold text-sm cursor-pointer ${
    characterConfig.bodyStyle === 'cubico' ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200' : 'border-slate-700 bg-slate-900 text-slate-300'
  }`;
  btnClasico.className = `py-2 px-3 rounded-xl border-2 font-bold text-sm cursor-pointer ${
    characterConfig.bodyStyle === 'clasico' ? 'border-sky-400 bg-sky-500/25 text-sky-200' : 'border-slate-700 bg-slate-900 text-slate-300'
  }`;

  const palettes = {
    skinColor: ['#f1c27d', '#fde68a', '#d97706', '#78350f', '#38bdf8', '#e2e8f0'],
    shirtColor: ['#0ea5e9', '#ef4444', '#10b981', '#f59e0b', '#a855f7', '#f8fafc'],
    pantsColor: ['#1e3a8a', '#0f172a', '#22c55e', '#78350f', '#64748b', '#dc2626'],
    hairColor: ['#451a03', '#facc15', '#0f172a', '#ef4444', '#94a3b8', '#064e3b']
  };

  const mapContainer = {
    skinColor: 'colors-skin',
    shirtColor: 'colors-shirt',
    pantsColor: 'colors-pants',
    hairColor: 'colors-hair'
  };

  Object.entries(palettes).forEach(([key, colors]) => {
    const el = document.getElementById(mapContainer[key]);
    el.innerHTML = '';
    colors.forEach((hex) => {
      const swatch = document.createElement('button');
      swatch.className = `w-5 h-5 rounded-md border-2 cursor-pointer ${characterConfig[key] === hex ? 'border-white scale-110' : 'border-slate-700'}`;
      swatch.style.backgroundColor = hex;
      swatch.addEventListener('click', () => {
        sound.beep();
        characterConfig[key] = hex;
        refreshStudioCharacter();
        renderStudioControls();
      });
      el.appendChild(swatch);
    });
  });

  const hats = [
    { id: 'none', label: '❌' },
    { id: 'crown', label: '👑' },
    { id: 'helmet', label: '🪖' },
    { id: 'ninja', label: '🥷' },
    { id: 'pirate', label: '🏴‍☠️' }
  ];
  const hatsEl = document.getElementById('studio-hats');
  hatsEl.innerHTML = '';
  hats.forEach((h) => {
    const b = document.createElement('button');
    b.className = `px-2.5 py-1.5 rounded-xl border-2 text-base cursor-pointer ${
      characterConfig.hat === h.id ? 'border-yellow-400 bg-yellow-400/20' : 'border-slate-700 bg-slate-900'
    }`;
    b.textContent = h.label;
    b.addEventListener('click', () => {
      sound.beep();
      characterConfig.hat = h.id;
      refreshStudioCharacter();
      renderStudioControls();
    });
    hatsEl.appendChild(b);
  });

  const backs = [
    { id: 'none', label: '❌' },
    { id: 'cape', label: '🦸' },
    { id: 'jetpack', label: '🚀' },
    { id: 'wings', label: '🪽' }
  ];
  const backsEl = document.getElementById('studio-backs');
  backsEl.innerHTML = '';
  backs.forEach((bk) => {
    const b = document.createElement('button');
    b.className = `px-2.5 py-1.5 rounded-xl border-2 text-base cursor-pointer ${
      characterConfig.back === bk.id ? 'border-sky-400 bg-sky-400/20' : 'border-slate-700 bg-slate-900'
    }`;
    b.textContent = bk.label;
    b.addEventListener('click', () => {
      sound.beep();
      characterConfig.back = bk.id;
      refreshStudioCharacter();
      renderStudioControls();
    });
    backsEl.appendChild(b);
  });

  const stats = characterConfig.stats;
  const used = stats.vitality + stats.agility + stats.jump + stats.power;
  const pointsLeft = MAX_STAT_POINTS - used;
  document.getElementById('studio-points-left').textContent = String(pointsLeft);

  const statDefs = [
    { key: 'vitality', label: '❤️ Vitalidad (Vida)' },
    { key: 'agility',  label: '⚡ Velocidad' },
    { key: 'jump',     label: '🦘 Salto' },
    { key: 'power',    label: '⚔️ Fuerza' }
  ];
  const statsEl = document.getElementById('studio-stats');
  statsEl.innerHTML = '';
  statDefs.forEach((st) => {
    const val = stats[st.key];
    const row = document.createElement('div');
    row.className = 'bg-slate-900/90 border border-slate-700 rounded-xl p-2 flex items-center justify-between';
    row.innerHTML = `
      <span class="font-bold text-slate-200">${st.label}</span>
      <div class="flex items-center gap-1.5">
        <button class="stat-dec w-6 h-6 rounded-lg bg-slate-700 hover:bg-rose-600 font-bold cursor-pointer">-</button>
        <span class="w-4 text-center font-extrabold text-amber-300">${val}</span>
        <button class="stat-inc w-6 h-6 rounded-lg bg-slate-700 hover:bg-emerald-600 font-bold cursor-pointer">+</button>
      </div>
    `;
    row.querySelector('.stat-dec').addEventListener('click', () => {
      if (stats[st.key] > 1) {
        stats[st.key]--;
        sound.beep();
        renderStudioControls();
      }
    });
    row.querySelector('.stat-inc').addEventListener('click', () => {
      if (pointsLeft > 0 && stats[st.key] < 4) {
        stats[st.key]++;
        sound.beep();
        renderStudioControls();
      }
    });
    statsEl.appendChild(row);
  });
}

// ============================================================================
// MENÚ PRINCIPAL Y MAPA DE 20 MUNDOS
// ============================================================================
function syncAvatarName(newName) {
  const clean = newName.slice(0, 18);
  characterConfig.avatarName = clean || 'Liam';
  inputAvatarName.value = clean;
  studioAvatarName.value = clean;
  db.save({ character: characterConfig });
}

function refreshMenuUI() {
  const data = db.getData();
  currentWorldId = Math.min(data.currentWorld || 1, data.unlockedWorld || 1);
  currentTheme = getThemeById(currentWorldId);

  inputAvatarName.value = characterConfig.avatarName || 'Liam';

  const btnFP = document.getElementById('btn-view-fp');
  const btnTP = document.getElementById('btn-view-tp');
  if (characterConfig.viewMode === 'first_person') {
    btnFP.className = 'view-select-btn p-3 rounded-2xl border-2 border-emerald-400 bg-emerald-500/20 flex items-center gap-3 cursor-pointer transition-all';
    btnTP.className = 'view-select-btn p-3 rounded-2xl border-2 border-slate-700 bg-slate-800/80 hover:border-sky-400 flex items-center gap-3 cursor-pointer transition-all';
  } else {
    btnTP.className = 'view-select-btn p-3 rounded-2xl border-2 border-sky-400 bg-sky-500/20 flex items-center gap-3 cursor-pointer transition-all';
    btnFP.className = 'view-select-btn p-3 rounded-2xl border-2 border-slate-700 bg-slate-800/80 hover:border-emerald-400 flex items-center gap-3 cursor-pointer transition-all';
  }

  const st = characterConfig.stats;
  const styleLabel = characterConfig.bodyStyle === 'clasico' ? 'Clásico' : 'Cúbico';
  const hatIcons = { none: 'Sin sombrero', crown: '👑', helmet: '🪖', ninja: '🥷', pirate: '🏴‍☠️' };
  document.getElementById('menu-hero-badge').textContent = characterConfig.bodyStyle === 'clasico' ? '🧱' : '🟦';
  document.getElementById('menu-hero-summary').textContent =
    `Estilo ${styleLabel} · ${hatIcons[characterConfig.hat] || ''} · ❤️${4 + st.vitality} ⚡${st.agility} 🦘${st.jump} ⚔️${st.power}`;

  document.getElementById('db-badge').textContent = `💾 Guardado en Navegador: Mundo ${data.unlockedWorld}/20`;
  document.getElementById('menu-world-icon').textContent = currentTheme.icon;
  document.getElementById('menu-world-grade').textContent = `Mundo ${currentTheme.id} · ${currentTheme.grade}`;
  document.getElementById('menu-world-name').textContent = currentTheme.name;
  document.getElementById('menu-world-math').textContent = `${currentTheme.mathFocus} · 10 Secciones · 21 Retos`;
  document.getElementById('play-world-num').textContent = String(currentTheme.id);

  const totalStars = Object.values(data.worldStats || {}).reduce((sum, s) => sum + (s.stars || 0), 0);
  document.getElementById('stat-stars').textContent = String(totalStars);
  document.getElementById('stat-solved').textContent = String(data.totalProblemsSolved || 0);
  document.getElementById('stat-monsters').textContent = String(data.totalMonstersDefeated || 0);

  applyThemeAtmosphere(currentTheme);
}

function renderWorldMap() {
  const grid = document.getElementById('world-map-grid');
  grid.innerHTML = '';
  const data = db.getData();
  const unlockedMax = data.unlockedWorld || 1;

  WORLD_THEMES.forEach((t) => {
    const isUnlocked = t.id <= unlockedMax;
    const isSelected = t.id === currentWorldId;
    const stats = data.worldStats?.[t.id];
    const starsStr = stats?.stars ? '⭐'.repeat(stats.stars) : isUnlocked ? '☆☆☆' : '🔒';

    const card = document.createElement('button');
    card.disabled = !isUnlocked;
    card.className = `text-left p-3 rounded-2xl border-2 transition-all flex flex-col justify-between ${
      !isUnlocked
        ? 'border-slate-800 bg-slate-950/70 opacity-55 cursor-not-allowed'
        : isSelected
          ? 'border-emerald-400 bg-emerald-500/20 cursor-pointer'
          : 'border-slate-700 bg-slate-800/85 hover:border-sky-400 cursor-pointer'
    }`;

    card.innerHTML = `
      <div class="flex items-center justify-between mb-1">
        <span class="text-2xl">${t.icon}</span>
        <span class="text-xs font-bold px-2 py-0.5 rounded-full bg-slate-900 text-sky-300">${t.grade}</span>
      </div>
      <div class="font-extrabold text-sm text-white leading-snug mb-1">${t.id}. ${t.name}</div>
      <div class="text-[11px] text-slate-300 mb-2">${t.mathFocus}</div>
      <div class="flex items-center justify-between text-xs font-bold">
        <span>${starsStr}</span>
        ${stats?.bestTime ? `<span class="text-emerald-300 font-mono-led">${formatTime(stats.bestTime)}</span>` : ''}
      </div>
    `;

    if (isUnlocked) {
      card.addEventListener('click', () => {
        sound.beep();
        db.save({ currentWorld: t.id });
        currentWorldId = t.id;
        worldMapModal.classList.add('hidden');
        worldMapModal.classList.remove('flex');
        refreshMenuUI();
        rebuildMenuPreview();
      });
    }
    grid.appendChild(card);
  });
}

// ============================================================================
// CONSTRUCCIÓN DEL MUNDO Y ARRANQUE
// ============================================================================
function clearWorld() {
  for (let i = scene.children.length - 1; i >= 0; i--) {
    const obj = scene.children[i];
    if (!obj.isLight && obj !== camera) scene.remove(obj);
  }
  while (camera.children.length > 0) camera.remove(camera.children[0]);
  confettiParticles = [];
  projectiles.length = 0;
}

function rebuildMenuPreview() {
  clearWorld();
  applyThemeAtmosphere(currentTheme);
  puzzles = generateWorldPuzzles(currentTheme);
  world = buildThemedWorld(scene, currentTheme, puzzles);
}

function startWorld(worldId) {
  sound.init();
  if (!characterConfig.avatarName || !characterConfig.avatarName.trim()) {
    characterConfig.avatarName = 'Liam';
  }
  currentWorldId = worldId;
  currentTheme = getThemeById(worldId);
  db.save({ currentWorld: worldId, character: characterConfig });

  const st = characterConfig.stats;
  maxHearts = 4 + st.vitality;
  moveSpeed = 8.4 + st.agility * 0.75;
  jumpSpeed = 11.2 + st.jump * 0.65;
  weaponDamageBonus = st.power - 1;

  clearWorld();
  applyThemeAtmosphere(currentTheme);

  puzzles = generateWorldPuzzles(currentTheme);
  world = buildThemedWorld(scene, currentTheme, puzzles);

  playerChar = createBlockyCharacter(characterConfig);
  scene.add(playerChar.mesh);

  fpArms = createFirstPersonArms(characterConfig);
  camera.add(fpArms.mesh);

  currentSpawn.copy(world.initialSpawn);
  playerPos.copy(world.initialSpawn);
  playerVel.set(0, 0, 0);
  onGround = false;

  hearts = maxHearts;
  invulnTimer = 0;
  unlockedTools.clear();
  equippedTool = null;
  renderHotbar();

  currentSection = 1;
  problemsSolved = 0;
  monstersDefeated = 0;
  elapsedSeconds = 0;
  fallsCount = 0;
  updateHUD();
  updateCameraVisibility();

  camera.position.set(playerPos.x, playerPos.y + EYE_HEIGHT, playerPos.z);
  camera.rotation.set(0, 0, 0, 'YXZ');

  startScreen.classList.add('hidden');
  victoryScreen.classList.add('hidden');
  victoryScreen.classList.remove('flex');
  pauseScreen.classList.add('hidden');
  pauseScreen.classList.remove('flex');
  hud.classList.remove('hidden');

  gameState = 'PLAYING';
  controls.lock();
}

// ============================================================================
// CÁMARA 1RA PERSONA VS 3RA PERSONA
// ============================================================================
function updateCameraVisibility() {
  const btnCam = document.getElementById('btn-camera');
  if (characterConfig.viewMode === 'first_person') {
    if (playerChar) playerChar.mesh.visible = false;
    if (fpArms) fpArms.mesh.visible = true;
    btnCam.textContent = '🖐️ 1ra Persona [V]';
  } else {
    if (playerChar) playerChar.mesh.visible = true;
    if (fpArms) fpArms.mesh.visible = false;
    btnCam.textContent = '🏃 3ra Persona [V]';
  }
}

function toggleCameraMode() {
  characterConfig.viewMode =
    characterConfig.viewMode === 'first_person' ? 'third_person' : 'first_person';
  db.save({ character: characterConfig });
  sound.beep();
  updateCameraVisibility();
}

function equipTool(toolId) {
  if (!unlockedTools.has(toolId)) return;
  equippedTool = toolId;
  sound.beep();
  if (playerChar) playerChar.setTool(toolId);
  if (fpArms) fpArms.setTool(toolId);
  renderHotbar();
}

function renderHotbar() {
  hotbarSlotsEl.innerHTML = '';
  TOOL_ORDER.forEach((tid, idx) => {
    const def = TOOL_DEFS[tid];
    const has = unlockedTools.has(tid);
    const active = equippedTool === tid;

    const slot = document.createElement('button');
    slot.className = `w-12 h-12 md:w-14 md:h-14 rounded-xl border-2 flex flex-col items-center justify-center relative transition-all pointer-events-auto cursor-pointer ${
      active
        ? 'border-yellow-400 bg-yellow-400/25 scale-105 shadow-lg'
        : has
          ? 'border-slate-500 bg-slate-800/90 hover:border-sky-400'
          : 'border-slate-800 bg-slate-950/80 opacity-40'
    }`;
    slot.title = has ? `${def.name}: ${def.desc}` : `${def.name} (Bloqueado)`;
    slot.innerHTML = `
      <span class="absolute top-0.5 left-1 text-[10px] font-bold text-slate-400">${idx + 1}</span>
      <span class="text-xl md:text-2xl">${has ? def.icon : '🔒'}</span>
    `;
    slot.addEventListener('click', () => equipTool(tid));
    hotbarSlotsEl.appendChild(slot);
  });
}

// ============================================================================
// VIDA, COMBATE Y KEYPAD
// ============================================================================
function updateHeartsUI() {
  const full = '❤️'.repeat(Math.max(0, hearts));
  const empty = '🖤'.repeat(Math.max(0, maxHearts - hearts));
  hudHearts.textContent = full + empty;
}

function damagePlayer(amount = 1, reason = '¡Cuidado!') {
  if (invulnTimer > 0 && reason === 'monster') return;
  hearts = Math.max(0, hearts - amount);
  updateHeartsUI();
  sound.hurt();

  damageFlash.classList.remove('opacity-0');
  damageFlash.classList.add('opacity-100');
  setTimeout(() => {
    damageFlash.classList.remove('opacity-100');
    damageFlash.classList.add('opacity-0');
  }, 180);

  if (reason === 'monster') invulnTimer = 1.2;

  if (hearts <= 0) {
    hearts = maxHearts;
    updateHeartsUI();
    fallsCount++;
    respawnAtCheckpoint();
    showToast('💔 ¡Sin corazones! Reapareces en el Checkpoint', 'bg-rose-600/95 border-rose-300');
  } else {
    showToast(`${reason} (-1 ❤️)`, 'bg-rose-600/95 border-rose-300');
  }
}

function healPlayer(amount = 1) {
  hearts = Math.min(maxHearts, hearts + amount);
  updateHeartsUI();
  sound.heartPickup();
}

function respawnAtCheckpoint() {
  sound.respawn();
  playerPos.copy(currentSpawn);
  playerVel.set(0, 0, 0);
  onGround = false;
}

function performAttack() {
  if (gameState !== 'PLAYING' || attackCooldown > 0 || !equippedTool) return;

  attackTimer = 0.25;
  attackCooldown = 0.34;

  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  dir.normalize();

  if (equippedTool === 'sword' || equippedTool === 'pickaxe') {
    sound.swordSwing();
    for (const m of world.monsters) {
      if (!m.alive) continue;
      const toM = new THREE.Vector3().subVectors(m.mesh.position, playerPos);
      toM.y = 0;
      if (toM.length() < 3.4) {
        hitMonster(m, 1 + weaponDamageBonus);
      }
    }
  } else if (equippedTool === 'pistol' || equippedTool === 'spear') {
    if (equippedTool === 'pistol') sound.laserShoot();
    else sound.spearThrow();

    const isSpear = equippedTool === 'spear';
    const projMesh = new THREE.Mesh(
      isSpear ? new THREE.BoxGeometry(0.12, 0.12, 0.9) : new THREE.BoxGeometry(0.18, 0.18, 0.35),
      new THREE.MeshBasicMaterial({ color: isSpear ? 0xf43f5e : 0x22d3ee })
    );
    const spawnOrigin = playerPos.clone().add(new THREE.Vector3(0, 1.35, 0)).addScaledVector(dir, 0.7);
    projMesh.position.copy(spawnOrigin);
    projMesh.lookAt(spawnOrigin.clone().add(dir));
    scene.add(projMesh);

    projectiles.push({
      mesh: projMesh,
      vel: dir.clone().multiplyScalar(isSpear ? 24 : 30),
      life: 1.6,
      damage: (isSpear ? 2 : 1) + weaponDamageBonus
    });
  }
}

function hitMonster(m, dmg) {
  m.hp -= dmg;
  m.flashTimer = 0.2;
  sound.monsterHit();
  if (m.hp <= 0) {
    m.alive = false;
    scene.remove(m.mesh);
    monstersDefeated++;
    showToast('👾 ¡Monstruo derrotado!', 'bg-amber-600/95 border-amber-300');
  }
}

function setupPointerLockEvents() {
  document.addEventListener('pointerlockchange', () => {
    const isLocked = document.pointerLockElement === renderer.domElement;
    if (!isLocked) {
      keys.forward = keys.backward = keys.left = keys.right = false;
      if (gameState === 'PLAYING') pauseGame();
    }
  });
}

function pauseGame() {
  if (gameState !== 'PLAYING') return;
  gameState = 'PAUSED';
  interactPrompt.classList.add('hidden');
  pauseScreen.classList.remove('hidden');
  pauseScreen.classList.add('flex');
  if (document.pointerLockElement) document.exitPointerLock();
}

function resumeGame() {
  if (gameState !== 'PAUSED') return;
  pauseScreen.classList.add('hidden');
  pauseScreen.classList.remove('flex');
  gameState = 'PLAYING';
  controls.lock();
}

function openKeypad(item) {
  activeInteractable = item;
  activeKeypadConfig = item;
  keypadInput = '';
  gameState = 'KEYPAD';

  keypadTitle.textContent = `🔐 ${item.label.toUpperCase()}`;
  keypadRewardBadge.textContent = item.rewardTool
    ? `Recompensa: ${TOOL_DEFS[item.rewardTool].icon} ${TOOL_DEFS[item.rewardTool].name}`
    : item.rewardType === 'heal'
      ? 'Recompensa: +1 Corazón ❤️'
      : 'Recompensa: Abrir Puerta';
  keypadQuestion.textContent = item.puzzle.question;
  keypadInputDisplay.textContent = '_';
  keypadBox.classList.remove('border-emerald-400', 'border-red-500', 'animate-shake');
  keypadBox.classList.add('border-slate-600');

  interactPrompt.classList.add('hidden');
  keypadModal.classList.remove('hidden');
  keypadModal.classList.add('flex');
  if (document.pointerLockElement) document.exitPointerLock();
}

function closeKeypad({ relock = false } = {}) {
  keypadModal.classList.add('hidden');
  keypadModal.classList.remove('flex');
  activeKeypadConfig = null;
  activeInteractable = null;

  if (relock) {
    gameState = 'PLAYING';
    controls.lock();
  } else if (gameState === 'KEYPAD') {
    gameState = 'PAUSED';
    pauseScreen.classList.remove('hidden');
    pauseScreen.classList.add('flex');
  }
}

function submitKeypadAnswer() {
  if (gameState !== 'KEYPAD' || !activeKeypadConfig || keypadInput === '') return;

  const userVal = parseInt(keypadInput, 10);
  if (userVal === activeKeypadConfig.puzzle.answer) {
    sound.success();
    problemsSolved++;
    activeInteractable.markSolved();

    if (activeInteractable.rewardType === 'door') {
      sound.doorOpen();
      activeInteractable.onSolve();
      showToast('🚪 ¡Puerta desbloqueada!');
    } else if (activeInteractable.rewardType === 'tool' && activeInteractable.rewardTool) {
      const tid = activeInteractable.rewardTool;
      unlockedTools.add(tid);
      equipTool(tid);
      healPlayer(1);
      showToast(`🛠️ ¡Obtuviste: ${TOOL_DEFS[tid].icon} ${TOOL_DEFS[tid].name}!`);
    } else {
      healPlayer(1);
      showToast('❤️ ¡+1 Corazón recuperado!');
    }

    updateHUD();
    closeKeypad({ relock: true });
  } else {
    keypadInput = '';
    keypadInputDisplay.textContent = '_';
    keypadBox.classList.remove('animate-shake', 'border-slate-600');
    void keypadBox.offsetWidth;
    keypadBox.classList.add('animate-shake', 'border-red-500');
    damagePlayer(1, '¡Clave incorrecta!');
  }
}

// ============================================================================
// FÍSICA AABB Y LÓGICA DEL MUNDO
// ============================================================================
function boxOverlapsPlayer(box, px, py, pz) {
  return (
    px + PLAYER_RADIUS > box.minX &&
    px - PLAYER_RADIUS < box.maxX &&
    pz + PLAYER_RADIUS > box.minZ &&
    pz - PLAYER_RADIUS < box.maxZ &&
    py + PLAYER_HEIGHT > box.minY &&
    py < box.maxY
  );
}

function updatePhysics(dt) {
  const forwardVec = new THREE.Vector3();
  camera.getWorldDirection(forwardVec);
  forwardVec.y = 0;
  forwardVec.normalize();

  const rightVec = new THREE.Vector3().crossVectors(forwardVec, new THREE.Vector3(0, 1, 0)).normalize();
  const moveDir = new THREE.Vector3();

  if (keys.forward) moveDir.add(forwardVec);
  if (keys.backward) moveDir.sub(forwardVec);
  if (keys.right) moveDir.add(rightVec);
  if (keys.left) moveDir.sub(rightVec);

  const isMoving = moveDir.lengthSq() > 0;
  if (isMoving) {
    moveDir.normalize();
    playerVel.x = moveDir.x * moveSpeed;
    playerVel.z = moveDir.z * moveSpeed;
  } else {
    playerVel.x = 0;
    playerVel.z = 0;
  }

  playerVel.y -= GRAVITY * dt;

  playerPos.x += playerVel.x * dt;
  for (const col of world.colliders) {
    if (!col.active) continue;
    if (boxOverlapsPlayer(col, playerPos.x, playerPos.y, playerPos.z)) {
      playerPos.x = playerVel.x > 0 ? col.minX - PLAYER_RADIUS - 0.001 : col.maxX + PLAYER_RADIUS + 0.001;
      playerVel.x = 0;
    }
  }

  playerPos.z += playerVel.z * dt;
  for (const col of world.colliders) {
    if (!col.active) continue;
    if (boxOverlapsPlayer(col, playerPos.x, playerPos.y, playerPos.z)) {
      playerPos.z = playerVel.z > 0 ? col.minZ - PLAYER_RADIUS - 0.001 : col.maxZ + PLAYER_RADIUS + 0.001;
      playerVel.z = 0;
    }
  }

  onGround = false;
  playerPos.y += playerVel.y * dt;
  for (const col of world.colliders) {
    if (!col.active) continue;
    if (boxOverlapsPlayer(col, playerPos.x, playerPos.y, playerPos.z)) {
      if (playerVel.y <= 0) {
        playerPos.y = col.maxY;
        playerVel.y = 0;
        onGround = true;
      } else {
        playerPos.y = col.minY - PLAYER_HEIGHT - 0.001;
        playerVel.y = 0;
      }
    }
  }

  const yaw = Math.atan2(forwardVec.x, forwardVec.z) + Math.PI;
  if (playerChar) {
    playerChar.mesh.position.copy(playerPos);
    playerChar.mesh.rotation.y = yaw;
    playerChar.animate(dt, isMoving && onGround, attackTimer);
  }
  if (fpArms) {
    fpArms.animate(dt, isMoving && onGround, attackTimer);
  }

  if (characterConfig.viewMode === 'first_person') {
    camera.position.set(playerPos.x, playerPos.y + EYE_HEIGHT, playerPos.z);
  } else {
    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir);
    const camTarget = new THREE.Vector3(playerPos.x, playerPos.y + 2.35, playerPos.z)
      .addScaledVector(camDir, -4.4);
    camera.position.copy(camTarget);
  }

  if (playerPos.y < -6.5) {
    fallsCount++;
    respawnAtCheckpoint();
    damagePlayer(1, '¡Caíste al abismo!');
  }
}

function updateWorldLogic(dt) {
  if (invulnTimer > 0) invulnTimer -= dt;
  if (attackTimer > 0) attackTimer -= dt;
  if (attackCooldown > 0) attackCooldown -= dt;

  for (let i = world.animatedDoors.length - 1; i >= 0; i--) {
    const d = world.animatedDoors[i];
    d.collider.active = false;
    d.collider.mesh.position.y += d.speed * dt;
    if (d.collider.mesh.position.y >= d.targetY) {
      d.collider.mesh.position.y = d.targetY;
      world.animatedDoors.splice(i, 1);
    }
  }

  for (const m of world.monsters) {
    if (!m.alive) continue;
    m.mesh.position.x += m.dir * m.speed * dt;
    if (m.mesh.position.x > m.baseX + m.range) m.dir = -1;
    if (m.mesh.position.x < m.baseX - m.range) m.dir = 1;
    m.mesh.rotation.y = m.dir > 0 ? Math.PI / 2 : -Math.PI / 2;

    if (m.flashTimer > 0) {
      m.flashTimer -= dt;
      m.mesh.scale.setScalar(1.12);
    } else {
      m.mesh.scale.setScalar(1.0);
    }

    const dist = Math.hypot(playerPos.x - m.mesh.position.x, playerPos.z - m.mesh.position.z);
    if (dist < 1.15 && Math.abs(playerPos.y - m.y) < 1.4) {
      playerVel.z = 5.5;
      damagePlayer(1, 'monster');
    }
  }

  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.life -= dt;
    p.mesh.position.addScaledVector(p.vel, dt);

    let hit = false;
    for (const m of world.monsters) {
      if (!m.alive) continue;
      const d = p.mesh.position.distanceTo(m.mesh.position.clone().add(new THREE.Vector3(0, 0.7, 0)));
      if (d < 1.05) {
        hitMonster(m, p.damage);
        hit = true;
        break;
      }
    }

    if (hit || p.life <= 0) {
      scene.remove(p.mesh);
      projectiles.splice(i, 1);
    }
  }

  for (const cp of world.checkpoints) {
    const dist = Math.hypot(playerPos.x - cp.position.x, playerPos.z - cp.position.z);
    if (dist < 2.2 && Math.abs(playerPos.y - cp.position.y) < 2.0) {
      if (cp.activate()) {
        currentSpawn.copy(cp.spawnPos);
        currentSection = cp.sectionNum;
        updateHUD();
        sound.success();
        showToast(`🏁 ¡Sección ${cp.sectionNum}/10 alcanzada!`);
      }
    }
  }

  let nearest = null;
  let minDist = INTERACT_DISTANCE;
  for (const item of world.interactables) {
    if (item.solved) continue;
    const d = playerPos.distanceTo(item.position);
    if (d < minDist) {
      minDist = d;
      nearest = item;
    }
  }

  if (nearest) {
    crosshair.classList.remove('bg-white', 'w-3', 'h-3');
    crosshair.classList.add('bg-emerald-400', 'w-4', 'h-4');
    interactPrompt.classList.remove('hidden');
    interactPrompt.classList.add('flex');
    interactText.textContent = `Presiona [E] · ${nearest.label}`;
  } else {
    crosshair.classList.remove('bg-emerald-400', 'w-4', 'h-4');
    crosshair.classList.add('bg-white', 'w-3', 'h-3');
    interactPrompt.classList.add('hidden');
    interactPrompt.classList.remove('flex');
  }

  const vz = world.victoryZone;
  if (
    playerPos.x >= vz.minX && playerPos.x <= vz.maxX &&
    playerPos.y >= vz.minY && playerPos.y <= vz.maxY &&
    playerPos.z >= vz.minZ && playerPos.z <= vz.maxZ
  ) {
    triggerVictory();
  }
}

function tryInteract() {
  if (gameState !== 'PLAYING' || !world) return;
  let nearest = null;
  let minDist = INTERACT_DISTANCE;
  for (const item of world.interactables) {
    if (item.solved) continue;
    const d = playerPos.distanceTo(item.position);
    if (d < minDist) {
      minDist = d;
      nearest = item;
    }
  }
  if (!nearest) return;

  if (nearest.kind === 'math_pedestal') {
    openKeypad(nearest);
  } else if (nearest.kind === 'tool_locked') {
    if (equippedTool === nearest.requiredTool) {
      sound.chestOpen();
      nearest.markSolved();
      nearest.onOpen();
      showToast(`✨ ¡${nearest.label} completado!`);
    } else {
      sound.error();
      const req = TOOL_DEFS[nearest.requiredTool];
      showToast(`🔒 Equipa ${req.icon} ${req.name} para abrirlo`, 'bg-amber-600/95 border-amber-300');
    }
  }
}

function spawnConfetti() {
  const colors = [0xef4444, 0xfacc15, 0x22c55e, 0x38bdf8, 0xa855f7];
  const geo = new THREE.BoxGeometry(0.2, 0.2, 0.06);
  const vz = world.victoryZone;
  const centerZ = (vz.minZ + vz.maxZ) / 2;

  for (let i = 0; i < 150; i++) {
    const p = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: colors[i % colors.length], side: THREE.DoubleSide }));
    p.position.set((Math.random() - 0.5) * 10, vz.maxY + 2 + Math.random() * 6, centerZ + (Math.random() - 0.5) * 8);
    p.userData = { vy: -(1.8 + Math.random() * 2.5), vx: (Math.random() - 0.5) * 2, vz: (Math.random() - 0.5) * 2, rot: (Math.random() - 0.5) * 8 };
    scene.add(p);
    confettiParticles.push(p);
  }
}

async function triggerVictory() {
  if (gameState === 'VICTORY') return;
  gameState = 'VICTORY';
  sound.victory();
  spawnConfetti();

  if (document.pointerLockElement) document.exitPointerLock();
  interactPrompt.classList.add('hidden');
  hud.classList.add('hidden');

  const starsCount = fallsCount <= 1 && problemsSolved >= 12 ? 3 : fallsCount <= 4 ? 2 : 1;
  await db.recordWorldCompletion(currentWorldId, {
    stars: starsCount,
    timeSeconds: elapsedSeconds,
    problemsSolved,
    monstersDefeated
  });

  document.getElementById('victory-avatar-name').textContent = characterConfig.avatarName || 'Liam';
  document.getElementById('victory-world-name').textContent = `${currentTheme.icon} ${currentTheme.name}`;
  document.getElementById('victory-stars').textContent = '⭐'.repeat(starsCount);
  document.getElementById('victory-time').textContent = formatTime(elapsedSeconds);
  document.getElementById('victory-problems').textContent = `${problemsSolved} / ${TOTAL_PROBLEMS_PER_WORLD}`;
  document.getElementById('victory-monsters').textContent = String(monstersDefeated);

  document.getElementById('btn-next-world').style.display = currentWorldId < 20 ? 'block' : 'none';
  victoryScreen.classList.remove('hidden');
  victoryScreen.classList.add('flex');
}

function formatTime(secs) {
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function updateHUD() {
  hudAvatarName.textContent = characterConfig.avatarName || 'Liam';
  hudWorldIcon.textContent = currentTheme.icon;
  hudWorldName.textContent = `Mundo ${currentTheme.id}: ${currentTheme.name}`;
  hudSection.textContent = `Sección ${currentSection}/10`;
  hudProblems.textContent = `${problemsSolved}/${TOTAL_PROBLEMS_PER_WORLD}`;
  hudTimer.textContent = formatTime(elapsedSeconds);
  updateHeartsUI();
}

function showToast(msg, colorClass = 'bg-emerald-600/95 border-emerald-300') {
  toastBanner.textContent = msg;
  toastBanner.className = `fixed top-20 left-1/2 -translate-x-1/2 ${colorClass} border-2 text-white font-bold px-6 py-2.5 rounded-2xl shadow-2xl transition-opacity duration-300 text-center opacity-100 text-sm md:text-base`;
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => {
    toastBanner.classList.remove('opacity-100');
    toastBanner.classList.add('opacity-0');
  }, 2300);
}

// ============================================================================
// EVENTOS UI
// ============================================================================
function setupEventListeners() {
  inputAvatarName.addEventListener('input', (e) => syncAvatarName(e.target.value));
  studioAvatarName.addEventListener('input', (e) => syncAvatarName(e.target.value));

  document.getElementById('btn-view-fp').addEventListener('click', () => {
    sound.beep();
    characterConfig.viewMode = 'first_person';
    db.save({ character: characterConfig });
    refreshMenuUI();
  });
  document.getElementById('btn-view-tp').addEventListener('click', () => {
    sound.beep();
    characterConfig.viewMode = 'third_person';
    db.save({ character: characterConfig });
    refreshMenuUI();
  });

  document.getElementById('btn-open-studio').addEventListener('click', () => {
    sound.beep();
    studioOpen = true;
    studioModal.classList.remove('hidden');
    studioModal.classList.add('flex');
    if (!studioScene) initStudioPreview();
    else refreshStudioCharacter();
    renderStudioControls();
  });

  document.getElementById('btn-close-studio').addEventListener('click', () => {
    sound.beep();
    studioOpen = false;
    db.save({ character: characterConfig });
    studioModal.classList.add('hidden');
    studioModal.classList.remove('flex');
    refreshMenuUI();
  });

  document.getElementById('studio-body-cubico').addEventListener('click', () => {
    sound.beep();
    characterConfig.bodyStyle = 'cubico';
    refreshStudioCharacter();
    renderStudioControls();
  });
  document.getElementById('studio-body-clasico').addEventListener('click', () => {
    sound.beep();
    characterConfig.bodyStyle = 'clasico';
    refreshStudioCharacter();
    renderStudioControls();
  });

  document.getElementById('btn-play').addEventListener('click', () => startWorld(currentWorldId));
  document.getElementById('btn-open-map').addEventListener('click', () => {
    sound.beep();
    renderWorldMap();
    worldMapModal.classList.remove('hidden');
    worldMapModal.classList.add('flex');
  });
  document.getElementById('btn-close-map').addEventListener('click', () => {
    worldMapModal.classList.add('hidden');
    worldMapModal.classList.remove('flex');
  });
  document.getElementById('btn-reset-db').addEventListener('click', async () => {
    await db.resetProgress();
    currentWorldId = 1;
    characterConfig = structuredClone(DEFAULT_CHARACTER);
    refreshMenuUI();
    renderWorldMap();
    rebuildMenuPreview();
    sound.beep();
  });

  document.getElementById('btn-camera').addEventListener('click', toggleCameraMode);
  document.getElementById('btn-sound').addEventListener('click', (e) => {
    const muted = sound.toggleMute();
    e.currentTarget.textContent = muted ? '🔇' : '🔊';
  });
  document.getElementById('btn-pause').addEventListener('click', pauseGame);
  document.getElementById('btn-resume').addEventListener('click', resumeGame);
  document.getElementById('btn-respawn-pause').addEventListener('click', () => {
    respawnAtCheckpoint();
    resumeGame();
  });
  document.getElementById('btn-quit').addEventListener('click', () => {
    pauseScreen.classList.add('hidden');
    pauseScreen.classList.remove('flex');
    hud.classList.add('hidden');
    refreshMenuUI();
    startScreen.classList.remove('hidden');
    gameState = 'MENU';
  });

  document.getElementById('btn-next-world').addEventListener('click', () => {
    startWorld(Math.min(20, currentWorldId + 1));
  });
  document.getElementById('btn-play-again').addEventListener('click', () => startWorld(currentWorldId));
  document.getElementById('btn-victory-menu').addEventListener('click', () => {
    victoryScreen.classList.add('hidden');
    victoryScreen.classList.remove('flex');
    refreshMenuUI();
    startScreen.classList.remove('hidden');
    gameState = 'MENU';
  });

  document.querySelectorAll('.num-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (gameState !== 'KEYPAD' || keypadInput.length >= 4) return;
      sound.beep();
      keypadInput += btn.dataset.num;
      keypadInputDisplay.textContent = keypadInput;
    });
  });
  document.getElementById('btn-keypad-clear').addEventListener('click', () => {
    sound.beep();
    keypadInput = '';
    keypadInputDisplay.textContent = '_';
  });
  document.getElementById('btn-keypad-submit').addEventListener('click', submitKeypadAnswer);
  document.getElementById('btn-keypad-close').addEventListener('click', () => closeKeypad({ relock: false }));

  renderer.domElement.addEventListener('mousedown', (e) => {
    if (e.button === 0 && gameState === 'PLAYING') {
      if (document.pointerLockElement !== renderer.domElement) controls.lock();
      else performAttack();
    }
  });

  window.addEventListener('keydown', (e) => {
    if (gameState === 'KEYPAD') {
      if (e.key >= '0' && e.key <= '9' && keypadInput.length < 4) {
        sound.beep();
        keypadInput += e.key;
        keypadInputDisplay.textContent = keypadInput;
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        sound.beep();
        keypadInput = keypadInput.slice(0, -1);
        keypadInputDisplay.textContent = keypadInput || '_';
      } else if (e.key === 'Enter') {
        e.preventDefault();
        submitKeypadAnswer();
      } else if (e.key === 'Escape') {
        closeKeypad({ relock: false });
      }
      return;
    }

    if (gameState !== 'PLAYING') return;

    switch (e.code) {
      case 'KeyW': case 'ArrowUp': keys.forward = true; break;
      case 'KeyS': case 'ArrowDown': keys.backward = true; break;
      case 'KeyA': case 'ArrowLeft': keys.left = true; break;
      case 'KeyD': case 'ArrowRight': keys.right = true; break;
      case 'Space':
        if (onGround) {
          playerVel.y = jumpSpeed;
          onGround = false;
          sound.jump();
        }
        break;
      case 'KeyE': tryInteract(); break;
      case 'KeyF': performAttack(); break;
      case 'KeyV': toggleCameraMode(); break;
      case 'KeyR':
        respawnAtCheckpoint();
        showToast('🔄 Regresaste al Checkpoint', 'bg-sky-600/95 border-sky-300');
        break;
      case 'Digit1': equipTool(TOOL_ORDER[0]); break;
      case 'Digit2': equipTool(TOOL_ORDER[1]); break;
      case 'Digit3': equipTool(TOOL_ORDER[2]); break;
      case 'Digit4': equipTool(TOOL_ORDER[3]); break;
      case 'Digit5': equipTool(TOOL_ORDER[4]); break;
    }
  });

  window.addEventListener('keyup', (e) => {
    switch (e.code) {
      case 'KeyW': case 'ArrowUp': keys.forward = false; break;
      case 'KeyS': case 'ArrowDown': keys.backward = false; break;
      case 'KeyA': case 'ArrowLeft': keys.left = false; break;
      case 'KeyD': case 'ArrowRight': keys.right = false; break;
    }
  });
}

// ============================================================================
// BUCLE PRINCIPAL
// ============================================================================
let lastTime = performance.now();
let menuAngle = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  if (studioOpen && studioRenderer && studioChar) {
    studioChar.mesh.rotation.y += dt * 1.1;
    studioRenderer.render(studioScene, studioCamera);
  }

  if (gameState === 'MENU') {
    menuAngle += dt * 0.16;
    camera.position.set(Math.sin(menuAngle) * 34, 18, -60 + Math.cos(menuAngle) * 45);
    camera.lookAt(0, 3, -75);
  } else if (gameState === 'PLAYING') {
    elapsedSeconds += dt;
    hudTimer.textContent = formatTime(elapsedSeconds);
    updatePhysics(dt);
    updateWorldLogic(dt);
  } else if (gameState === 'VICTORY') {
    for (const p of confettiParticles) {
      p.position.y += p.userData.vy * dt;
      p.position.x += p.userData.vx * dt;
      p.position.z += p.userData.vz * dt;
      p.rotation.x += p.userData.rot * dt;
      p.rotation.y += p.userData.rot * dt;
      if (p.position.y < 3) p.position.y = 14 + Math.random() * 4;
    }
  }

  renderer.render(scene, camera);
}

// ============================================================================
// ARRANQUE
// ============================================================================
async function bootstrap() {
  initThree();
  const saved = await db.init();
  characterConfig = saved.character || structuredClone(DEFAULT_CHARACTER);
  currentWorldId = saved.currentWorld || 1;
  currentTheme = getThemeById(currentWorldId);

  refreshMenuUI();
  rebuildMenuPreview();
  setupEventListeners();
  requestAnimationFrame(animate);
}

bootstrap();
