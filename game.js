import * as THREE from 'three';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { sound } from './audio.js';
import { db, DEFAULT_CHARACTER, DEFAULT_SETTINGS } from './storageDB.js';
import { WORLD_THEMES, getThemeById } from './themes20.js';
import { generateWorldPuzzles, adaptiveState } from './mathEngine.js';
import { buildThemedWorld } from './levels.js';
import { launchMinigame } from './minigames.js';
import {
  HERO_PRESETS,
  TOOL_DEFS,
  createBlockyCharacter,
  createFirstPersonArms,
  createMonsterMesh
} from './character.js';

/**
 * game.js
 * Motor 3D de LIAM ONE con Mini-Mapa configurable, Monedas, Llaves de colores,
 * Cristales de Conocimiento, Compañero Robot Bit-Bot, Tienda, Minijuegos,
 * Dificultad Adaptativa (6-17 años), Vidas + Escudos y Guardado en Navegador.
 */

const PLAYER_RADIUS = 0.42;
const PLAYER_HEIGHT = 1.85;
const EYE_HEIGHT = 1.62;
const GRAVITY = 28.0;
const INTERACT_DISTANCE = 3.8;
const TOTAL_PROBLEMS_PER_WORLD = 21;
const MAX_STAT_POINTS = 8;

const TOOL_ORDER = ['sword', 'metralleta', 'bazooka', 'freezer', 'pickaxe'];

let gameState = 'MENU';
let currentWorldId = 1;
let currentTheme = WORLD_THEMES[0];
let characterConfig = structuredClone(DEFAULT_CHARACTER);
let settingsConfig = structuredClone(DEFAULT_SETTINGS);

let scene, camera, renderer, controls;
let world = null;
let puzzles = null;

let playerChar = null;
let fpArms = null;
let robotMesh = null;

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

let lives = 3;
let hearts = 5;
let shields = 1;
let runCoinsEarned = 0;
let sessionCoins = 25;
const keysInventory = { blue: 0, gold: 0 };

let invulnTimer = 0;
let cameraShakeTimer = 0;
let attackTimer = 0;
let attackCooldown = 0;
let unlockedTools = new Set();
let weaponLevels = { sword: 1, metralleta: 1, bazooka: 1, freezer: 1, pickaxe: 1 };
let unlockedAccessories = new Set(['none', 'cape']);
let equippedTool = null;
const projectiles = [];
const enemyProjectiles = [];
const fxParticles = [];

// Geometrías compartidas para optimización
const SHARED_BOLT_GEO = new THREE.BoxGeometry(0.2, 0.2, 0.38);
const SHARED_SPEAR_GEO = new THREE.BoxGeometry(0.12, 0.12, 0.9);
const SHARED_FX_GEO = new THREE.BoxGeometry(0.22, 0.22, 0.22);
const SHARED_ENEMY_BOLT_MAT = new THREE.MeshBasicMaterial({ color: 0xef4444 });

const keys = { forward: false, backward: false, left: false, right: false };

let currentSection = 1;
let problemsSolved = 0;
let monstersDefeated = 0;
let elapsedSeconds = 0;
let fallsCount = 0;
let hintsUsed = 0;

let activeKeypadConfig = null;
let activeInteractable = null;
let keypadInput = '';
let keypadAttempts = 0;
let confettiParticles = [];
let listeningKeybind = null;

// DOM
const container = document.getElementById('game-container');
const hud = document.getElementById('hud');
const damageFlash = document.getElementById('damage-flash');
const successFlash = document.getElementById('success-flash');
const hudAvatarName = document.getElementById('hud-avatar-name');
const hudWorldIcon = document.getElementById('hud-world-icon');
const hudWorldName = document.getElementById('hud-world-name');
const hudSection = document.getElementById('hud-section');
const hudCoins = document.getElementById('hud-coins');
const hudKeys = document.getElementById('hud-keys');
const hudProblems = document.getElementById('hud-problems');
const hudTimer = document.getElementById('hud-timer');
const hudHearts = document.getElementById('hud-hearts');
const hudLives = document.getElementById('hud-lives');
const hudShields = document.getElementById('hud-shields');
const minimapWrapper = document.getElementById('minimap-wrapper');
const minimapCanvas = document.getElementById('minimap-canvas');
const minimapCtx = minimapCanvas.getContext('2d');
const robotBubble = document.getElementById('robot-bubble');
const robotText = document.getElementById('robot-text');

const crosshair = document.getElementById('crosshair');
const interactPrompt = document.getElementById('interact-prompt');
const interactText = document.getElementById('interact-text');
const toastBanner = document.getElementById('toast-banner');
const rewardBurst = document.getElementById('reward-burst');
const rewardBurstCard = document.getElementById('reward-burst-card');
const rewardBurstIcon = document.getElementById('reward-burst-icon');
const rewardBurstTitle = document.getElementById('reward-burst-title');
const rewardBurstSub = document.getElementById('reward-burst-sub');
const hotbarSlotsEl = document.getElementById('hotbar-slots');

const inputAvatarName = document.getElementById('input-avatar-name');
const studioAvatarName = document.getElementById('studio-avatar-name');

const startScreen = document.getElementById('start-screen');
const settingsModal = document.getElementById('settings-modal');
const shopModal = document.getElementById('shop-modal');
const minigameModal = document.getElementById('minigame-modal');
const minigameContainer = document.getElementById('minigame-container');
const studioModal = document.getElementById('character-studio-modal');
const worldMapModal = document.getElementById('world-map-modal');
const pauseScreen = document.getElementById('pause-screen');
const gameoverScreen = document.getElementById('gameover-screen');
const victoryScreen = document.getElementById('victory-screen');
const keypadModal = document.getElementById('keypad-modal');
const keypadBox = document.getElementById('keypad-box');
const keypadTitle = document.getElementById('keypad-title');
const keypadRewardBadge = document.getElementById('keypad-reward-badge');
const keypadQuestion = document.getElementById('keypad-question');
const keypadHintBox = document.getElementById('keypad-hint-box');
const keypadInputDisplay = document.getElementById('keypad-input-display');

// ============================================================================
// THREE.JS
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
// MINI-MAPA (PARTE SUPERIOR DERECHA)
// ============================================================================
function drawMinimap() {
  if (!settingsConfig.showMinimap || !world) return;

  const w = minimapCanvas.width;
  const h = minimapCanvas.height;
  minimapCtx.clearRect(0, 0, w, h);

  // Fondo del radar
  minimapCtx.fillStyle = '#0f172a';
  minimapCtx.fillRect(0, 0, w, h);

  // Centro del minimapa = jugador; escala: 1 unidad = 2.6 px
  const scale = 2.6;
  const cx = w / 2;
  const cy = h / 2;

  const toMapX = (wx) => cx + (wx - playerPos.x) * scale;
  const toMapY = (wz) => cy + (wz - playerPos.z) * scale;

  // Corredor principal (referencia visual)
  minimapCtx.fillStyle = 'rgba(56, 189, 248, 0.16)';
  const corrLeft = toMapX(-7);
  const corrRight = toMapX(7);
  minimapCtx.fillRect(corrLeft, 0, corrRight - corrLeft, h);

  // Interactuables (Puertas, Minijuegos, Pedestales)
  for (const item of world.interactables) {
    const mx = toMapX(item.position.x);
    const my = toMapY(item.position.z);
    if (mx < -10 || mx > w + 10 || my < -10 || my > h + 10) continue;

    if (item.kind === 'minigame') {
      minimapCtx.fillStyle = item.solved ? '#22c55e' : '#facc15';
      minimapCtx.beginPath();
      minimapCtx.arc(mx, my, 4.2, 0, Math.PI * 2);
      minimapCtx.fill();
    } else if (item.kind === 'key_door' || item.kind === 'tool_locked') {
      minimapCtx.fillStyle = item.solved ? '#22c55e' : '#a855f7';
      minimapCtx.fillRect(mx - 3, my - 3, 6, 6);
    } else {
      minimapCtx.fillStyle = item.solved ? '#22c55e' : '#38bdf8';
      minimapCtx.fillRect(mx - 2.5, my - 2.5, 5, 5);
    }
  }

  // Cristales
  for (const c of world.collectibles) {
    if (c.collected) continue;
    const mx = toMapX(c.position.x);
    const my = toMapY(c.position.z);
    minimapCtx.fillStyle = '#22d3ee';
    minimapCtx.beginPath();
    minimapCtx.arc(mx, my, 3.5, 0, Math.PI * 2);
    minimapCtx.fill();
  }

  // Monstruos
  for (const m of world.monsters) {
    if (!m.alive) continue;
    const mx = toMapX(m.mesh.position.x);
    const my = toMapY(m.mesh.position.z);
    minimapCtx.fillStyle = m.frozenTimer > 0 ? '#7dd3fc' : '#ef4444';
    minimapCtx.beginPath();
    minimapCtx.arc(mx, my, 3.5, 0, Math.PI * 2);
    minimapCtx.fill();
  }

  // Jugador en el centro con flecha de dirección
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const angle = Math.atan2(dir.x, dir.z);

  minimapCtx.save();
  minimapCtx.translate(cx, cy);
  minimapCtx.rotate(-angle + Math.PI);
  minimapCtx.fillStyle = '#ffffff';
  minimapCtx.beginPath();
  minimapCtx.moveTo(0, -6);
  minimapCtx.lineTo(4.5, 5);
  minimapCtx.lineTo(-4.5, 5);
  minimapCtx.closePath();
  minimapCtx.fill();
  minimapCtx.restore();
}

function applyMinimapVisibility() {
  minimapWrapper.style.display = settingsConfig.showMinimap ? 'block' : 'none';
}

function applyTextSize() {
  document.body.dataset.textSize = settingsConfig.textSize || 'grande';
}

// ============================================================================
// COMPAÑERO ROBOT BIT-BOT
// ============================================================================
function robotSay(msg) {
  robotText.textContent = msg;
  robotBubble.classList.remove('opacity-0');
  robotBubble.classList.add('opacity-100');
  clearTimeout(robotSay._t);
  robotSay._t = setTimeout(() => {
    robotBubble.classList.remove('opacity-100');
    robotBubble.classList.add('opacity-0');
  }, 4200);
}

// ============================================================================
// CONFIGURACIONES Y TIENDA MATEMÁTICA
// ============================================================================
function formatKeyLabel(code) {
  if (!code) return '?';
  return code.replace('Key', '').replace('Digit', '');
}

function renderSettingsModal() {
  const btnMini = document.getElementById('toggle-minimap');
  btnMini.textContent = settingsConfig.showMinimap ? 'ACTIVADO' : 'OCULTO';
  btnMini.className = `arcade-btn ${settingsConfig.showMinimap ? 'btn-green' : 'btn-red'} px-4 py-1.5 rounded-xl font-bold text-xs cursor-pointer`;

  const btnAdap = document.getElementById('toggle-adaptive');
  btnAdap.textContent = settingsConfig.adaptiveDifficulty ? 'ACTIVADA' : 'FIJA';
  btnAdap.className = `arcade-btn ${settingsConfig.adaptiveDifficulty ? 'btn-green' : 'btn-slate'} px-4 py-1.5 rounded-xl font-bold text-xs cursor-pointer`;

  const btnSnd = document.getElementById('toggle-sound');
  btnSnd.textContent = sound.muted ? 'SILENCIO' : 'ACTIVADO';
  btnSnd.className = `arcade-btn ${sound.muted ? 'btn-red' : 'btn-green'} px-4 py-1.5 rounded-xl font-bold text-xs cursor-pointer`;

  const btnMus = document.getElementById('toggle-music');
  btnMus.textContent = settingsConfig.musicEnabled !== false ? 'ACTIVADA' : 'APAGADA';
  btnMus.className = `arcade-btn ${settingsConfig.musicEnabled !== false ? 'btn-green' : 'btn-red'} px-4 py-1.5 rounded-xl font-bold text-xs cursor-pointer`;

  document.querySelectorAll('.age-btn').forEach((b) => {
    const active = b.dataset.age === settingsConfig.ageGroup;
    b.className = `age-btn py-2 rounded-xl border-2 font-bold cursor-pointer ${
      active ? 'border-sky-400 bg-sky-500/25 text-sky-200' : 'border-slate-700 bg-slate-900 text-slate-300'
    }`;
  });

  document.querySelectorAll('.tsize-btn').forEach((b) => {
    const active = b.dataset.tsize === (settingsConfig.textSize || 'grande');
    b.className = `tsize-btn py-2 rounded-xl border-2 font-bold cursor-pointer ${
      active ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200' : 'border-slate-700 bg-slate-900 text-slate-300'
    }`;
  });

  // Panel de teclas personalizables
  const kb = settingsConfig.keybinds || DEFAULT_SETTINGS.keybinds;
  const kbDefs = [
    { key: 'interact', label: 'Interactuar (Sumas / Cajas)' },
    { key: 'respawn',  label: 'Volver al Checkpoint' },
    { key: 'camera',   label: 'Cambiar Vista (1ra/3ra)' },
    { key: 'shop',     label: 'Abrir Tienda' },
    { key: 'attack',   label: 'Atacar (Tecla extra)' }
  ];
  const kbList = document.getElementById('keybinds-list');
  kbList.innerHTML = '';
  kbDefs.forEach((d) => {
    const isListening = listeningKeybind === d.key;
    const row = document.createElement('div');
    row.className = 'flex items-center justify-between bg-slate-900/90 border border-slate-700 rounded-xl px-3 py-1.5';
    row.innerHTML = `
      <span class="font-semibold text-slate-200">${d.label}</span>
      <button class="kb-btn px-3 py-1 rounded-lg font-extrabold border cursor-pointer ${
        isListening ? 'bg-amber-500 text-slate-950 border-amber-300 animate-pulse' : 'bg-slate-800 text-sky-300 border-slate-600 hover:border-sky-400'
      }">${isListening ? 'Pulsa tecla...' : formatKeyLabel(kb[d.key])}</button>
    `;
    row.querySelector('.kb-btn').addEventListener('click', () => {
      sound.beep();
      listeningKeybind = d.key;
      renderSettingsModal();
    });
    kbList.appendChild(row);
  });
}

function openSettings() {
  sound.beep();
  renderSettingsModal();
  settingsModal.classList.remove('hidden');
  settingsModal.classList.add('flex');
  if (document.pointerLockElement) document.exitPointerLock();
}

function showBigReward(icon, title, subtitle = '', borderColor = 'border-yellow-400') {
  rewardBurstIcon.textContent = icon;
  rewardBurstTitle.textContent = title;
  rewardBurstSub.textContent = subtitle;
  rewardBurstCard.className = `bg-slate-900/95 border-4 ${borderColor} rounded-3xl px-7 py-4 shadow-2xl text-center flex items-center gap-4`;

  rewardBurst.classList.remove('hidden', 'animate-reward');
  void rewardBurst.offsetWidth;
  rewardBurst.classList.add('animate-reward');

  clearTimeout(showBigReward._t);
  showBigReward._t = setTimeout(() => {
    rewardBurst.classList.add('hidden');
    rewardBurst.classList.remove('animate-reward');
  }, 1900);
}

function renderShopModal() {
  document.getElementById('shop-coins').textContent = `${sessionCoins} 🪙`;
  const list = document.getElementById('shop-items');
  list.innerHTML = '';

  const shopEntries = [
    // Armas comprables o mejorables
    ...['sword', 'metralleta', 'bazooka', 'freezer', 'pickaxe'].map((wid) => {
      const def = TOOL_DEFS[wid];
      const owned = unlockedTools.has(wid);
      const lvl = weaponLevels[wid] || 1;
      const price = owned ? lvl * 25 : Math.max(20, def.price);
      const maxed = owned && lvl >= 3;
      return {
        id: `wp_${wid}`,
        title: owned ? `${def.icon} Mejorar ${def.name} (Nv.${lvl})` : `${def.icon} ${def.name}`,
        desc: owned ? (maxed ? '¡Nivel Máximo alcanzado!' : `Sube a Nv.${lvl + 1} (+1 daño/potencia)`) : def.desc,
        price,
        disabled: maxed || sessionCoins < price,
        btnText: maxed ? '⭐ Nv. MÁX' : owned ? `Mejorar · ${price} 🪙` : `Comprar · ${price} 🪙`,
        onBuy: () => {
          if (!owned) {
            unlockedTools.add(wid);
            weaponLevels[wid] = 1;
            equipTool(wid);
          } else {
            weaponLevels[wid] = lvl + 1;
          }
          db.save({ purchasedWeapons: Array.from(unlockedTools), weaponLevels });
          renderHotbar();
          showBigReward(def.icon, owned ? `¡${def.name} Nv.${weaponLevels[wid]}!` : `¡${def.name}!`, 'Mejora equipada', 'border-amber-400');
        }
      };
    }),
    // Accesorios equipables con monedas
    {
      id: 'acc_crown',
      title: '👑 Corona Dorada',
      desc: 'Accesorio real para tu avatar 3D',
      price: 40,
      disabled: unlockedAccessories.has('crown') || sessionCoins < 40,
      btnText: unlockedAccessories.has('crown') ? '✅ Desbloqueado' : 'Comprar · 40 🪙',
      onBuy: () => {
        unlockedAccessories.add('crown');
        characterConfig.hat = 'crown';
        db.save({ unlockedAccessories: Array.from(unlockedAccessories), character: characterConfig });
        showBigReward('👑', '¡CORONA DORADA!', 'Equipada en tu avatar', 'border-yellow-400');
      }
    },
    {
      id: 'acc_jetpack',
      title: '🚀 Jetpack Propulsor',
      desc: 'Mochila espacial +1 ⚡ Velocidad',
      price: 50,
      disabled: unlockedAccessories.has('jetpack') || sessionCoins < 50,
      btnText: unlockedAccessories.has('jetpack') ? '✅ Desbloqueado' : 'Comprar · 50 🪙',
      onBuy: () => {
        unlockedAccessories.add('jetpack');
        characterConfig.back = 'jetpack';
        moveSpeed += 0.8;
        db.save({ unlockedAccessories: Array.from(unlockedAccessories), character: characterConfig });
        showBigReward('🚀', '¡JETPACK EQUIPADO!', '+Velocidad extra', 'border-sky-400');
      }
    },
    {
      id: 'acc_wings',
      title: '🪽 Alas de Cristal',
      desc: 'Alas luminosas +1 🦘 Salto',
      price: 60,
      disabled: unlockedAccessories.has('wings') || sessionCoins < 60,
      btnText: unlockedAccessories.has('wings') ? '✅ Desbloqueado' : 'Comprar · 60 🪙',
      onBuy: () => {
        unlockedAccessories.add('wings');
        characterConfig.back = 'wings';
        jumpSpeed += 0.7;
        db.save({ unlockedAccessories: Array.from(unlockedAccessories), character: characterConfig });
        showBigReward('🪽', '¡ALAS DE CRISTAL!', '+Salto mejorado', 'border-cyan-400');
      }
    },
    // Suministros
    {
      id: 'sup_shield',
      title: '🛡️ +1 Escudo Matemático',
      desc: 'Absorbe errores o golpes',
      price: 10,
      disabled: sessionCoins < 10,
      btnText: 'Comprar · 10 🪙',
      onBuy: () => { shields++; }
    },
    {
      id: 'sup_heart',
      title: '❤️ +1 Corazón de Vida',
      desc: 'Recupera energía vital',
      price: 10,
      disabled: sessionCoins < 10,
      btnText: 'Comprar · 10 🪙',
      onBuy: () => { healPlayer(1); }
    },
    {
      id: 'sup_bluekey',
      title: '🗝️ Llave Azul',
      desc: 'Abre la Sala Secreta Azul',
      price: 25,
      disabled: sessionCoins < 25,
      btnText: 'Comprar · 25 🪙',
      onBuy: () => { keysInventory.blue++; }
    }
  ];

  shopEntries.forEach((it) => {
    const card = document.createElement('div');
    card.className = 'bg-slate-800/90 border-2 border-slate-700 rounded-2xl p-3 flex flex-col justify-between';
    card.innerHTML = `
      <div>
        <div class="font-extrabold text-sm text-white">${it.title}</div>
        <div class="text-xs text-slate-300 mb-2">${it.desc}</div>
      </div>
      <button ${it.disabled ? 'disabled' : ''} class="arcade-btn ${it.disabled ? 'btn-slate opacity-55' : 'btn-amber'} py-1.5 rounded-xl font-bold text-xs cursor-pointer">
        ${it.btnText}
      </button>
    `;
    const btn = card.querySelector('button');
    if (!it.disabled) {
      btn.addEventListener('click', () => {
        sessionCoins -= it.price;
        sound.chestOpen();
        it.onBuy();
        db.save({ coins: sessionCoins });
        updateHUD();
        renderShopModal();
      });
    }
    list.appendChild(card);
  });
}

function openShop() {
  if (gameState !== 'PLAYING') return;
  gameState = 'PAUSED';
  if (document.pointerLockElement) document.exitPointerLock();
  renderShopModal();
  shopModal.classList.remove('hidden');
  shopModal.classList.add('flex');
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

  studioScene.add(new THREE.HemisphereLight(0xffffff, 0x334155, 1.1));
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
  const mapContainer = { skinColor: 'colors-skin', shirtColor: 'colors-shirt', pantsColor: 'colors-pants', hairColor: 'colors-hair' };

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

  const hatsEl = document.getElementById('studio-hats');
  hatsEl.innerHTML = '';
  [{ id: 'none', label: '❌' }, { id: 'crown', label: '👑' }, { id: 'helmet', label: '🪖' }, { id: 'ninja', label: '🥷' }, { id: 'pirate', label: '🏴‍☠️' }].forEach((h) => {
    const b = document.createElement('button');
    b.className = `px-2.5 py-1.5 rounded-xl border-2 text-base cursor-pointer ${characterConfig.hat === h.id ? 'border-yellow-400 bg-yellow-400/20' : 'border-slate-700 bg-slate-900'}`;
    b.textContent = h.label;
    b.addEventListener('click', () => { sound.beep(); characterConfig.hat = h.id; refreshStudioCharacter(); renderStudioControls(); });
    hatsEl.appendChild(b);
  });

  const backsEl = document.getElementById('studio-backs');
  backsEl.innerHTML = '';
  [{ id: 'none', label: '❌' }, { id: 'cape', label: '🦸' }, { id: 'jetpack', label: '🚀' }, { id: 'wings', label: '🪽' }].forEach((bk) => {
    const b = document.createElement('button');
    b.className = `px-2.5 py-1.5 rounded-xl border-2 text-base cursor-pointer ${characterConfig.back === bk.id ? 'border-sky-400 bg-sky-400/20' : 'border-slate-700 bg-slate-900'}`;
    b.textContent = bk.label;
    b.addEventListener('click', () => { sound.beep(); characterConfig.back = bk.id; refreshStudioCharacter(); renderStudioControls(); });
    backsEl.appendChild(b);
  });

  const stats = characterConfig.stats;
  const used = stats.vitality + stats.agility + stats.jump + stats.power;
  const pointsLeft = MAX_STAT_POINTS - used;
  document.getElementById('studio-points-left').textContent = String(pointsLeft);

  const statsEl = document.getElementById('studio-stats');
  statsEl.innerHTML = '';
  [
    { key: 'vitality', label: '❤️ Vitalidad' },
    { key: 'agility',  label: '⚡ Velocidad' },
    { key: 'jump',     label: '🦘 Salto' },
    { key: 'power',    label: '⚔️ Fuerza' }
  ].forEach((st) => {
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
    row.querySelector('.stat-dec').addEventListener('click', () => { if (stats[st.key] > 1) { stats[st.key]--; sound.beep(); renderStudioControls(); } });
    row.querySelector('.stat-inc').addEventListener('click', () => { if (pointsLeft > 0 && stats[st.key] < 4) { stats[st.key]++; sound.beep(); renderStudioControls(); } });
    statsEl.appendChild(row);
  });
}

// ============================================================================
// MENÚ PRINCIPAL Y MAPA DE PROGRESIÓN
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
  document.getElementById('menu-hero-badge').textContent = characterConfig.bodyStyle === 'clasico' ? '🧱' : '🟦';
  document.getElementById('menu-hero-summary').textContent =
    `Estilo ${styleLabel} · ❤️${4 + st.vitality} ⚡${st.agility} 🦘${st.jump} ⚔️${st.power}`;

  document.getElementById('db-badge').textContent = `💾 Mundo ${data.unlockedWorld}/20`;
  document.getElementById('menu-world-icon').textContent = currentTheme.icon;
  document.getElementById('menu-world-grade').textContent = `Mundo ${currentTheme.id} · ${currentTheme.grade}`;
  document.getElementById('menu-world-name').textContent = currentTheme.name;
  document.getElementById('menu-world-math').textContent = currentTheme.story;
  document.getElementById('play-world-num').textContent = String(currentTheme.id);

  const totalStars = Object.values(data.worldStats || {}).reduce((sum, s) => sum + (s.stars || 0), 0);
  const crys = data.crystals || { add: 0, sub: 0, mult: 0, div: 0 };
  const totalCrystals = (crys.add || 0) + (crys.sub || 0) + (crys.mult || 0) + (crys.div || 0);

  document.getElementById('stat-coins').textContent = String(data.coins || 0);
  document.getElementById('stat-stars').textContent = String(totalStars);
  document.getElementById('stat-crystals').textContent = String(totalCrystals);
  document.getElementById('stat-solved').textContent = String(data.totalProblemsSolved || 0);

  applyThemeAtmosphere(currentTheme);
}

function renderWorldMap() {
  const data = db.getData();
  const crys = data.crystals || { add: 0, sub: 0, mult: 0, div: 0 };
  document.getElementById('progression-crystals').innerHTML = `
    <div class="text-emerald-300">💎 Suma: ${crys.add}</div>
    <div class="text-sky-300">💎 Resta: ${crys.sub}</div>
    <div class="text-amber-300">💎 Multip.: ${crys.mult}</div>
    <div class="text-purple-300">💎 División: ${crys.div}</div>
  `;

  const grid = document.getElementById('world-map-grid');
  grid.innerHTML = '';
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
        <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-900 text-sky-300">${t.grade}</span>
      </div>
      <div class="font-extrabold text-sm text-white leading-snug mb-1">${t.id}. ${t.name}</div>
      <div class="text-[11px] text-slate-300 mb-1">${t.mathFocus}</div>
      <div class="text-[10px] text-rose-300 mb-2">Jefe: ${t.bossIcon} ${t.bossName}</div>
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
  enemyProjectiles.length = 0;
  fxParticles.length = 0;
}

function rebuildMenuPreview() {
  clearWorld();
  applyThemeAtmosphere(currentTheme);
  puzzles = generateWorldPuzzles(currentTheme);
  world = buildThemedWorld(scene, currentTheme, puzzles);
}

function startWorld(worldId) {
  sound.init();
  const data = db.getData();
  currentWorldId = worldId;
  currentTheme = getThemeById(worldId);
  adaptiveState.setAgeGroup(settingsConfig.ageGroup);
  db.save({ currentWorld: worldId, character: characterConfig, settings: settingsConfig });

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

  lives = 3;
  hearts = maxHearts;
  shields = 1;
  sessionCoins = data.coins || 25;
  runCoinsEarned = 0;
  keysInventory.blue = 0;
  keysInventory.gold = 0;

  invulnTimer = 0;
  unlockedTools.clear();
  (data.purchasedWeapons || ['sword']).forEach((w) => unlockedTools.add(w));
  if (currentTheme.worldWeapon) unlockedTools.add(currentTheme.worldWeapon);
  weaponLevels = { sword: 1, metralleta: 1, bazooka: 1, freezer: 1, pickaxe: 1, ...(data.weaponLevels || {}) };
  unlockedAccessories = new Set(data.unlockedAccessories || ['none', 'cape']);
  equippedTool = currentTheme.worldWeapon || 'sword';
  playerChar.setTool(equippedTool);
  fpArms.setTool(equippedTool);
  renderHotbar();

  currentSection = 1;
  problemsSolved = 0;
  monstersDefeated = 0;
  elapsedSeconds = 0;
  fallsCount = 0;
  hintsUsed = 0;
  updateHUD();
  applyMinimapVisibility();
  updateCameraVisibility();

  camera.position.set(playerPos.x, playerPos.y + EYE_HEIGHT, playerPos.z);
  camera.rotation.set(0, 0, 0, 'YXZ');

  gameoverScreen.classList.add('hidden');
  gameoverScreen.classList.remove('flex');
  startScreen.classList.add('hidden');
  victoryScreen.classList.add('hidden');
  victoryScreen.classList.remove('flex');
  pauseScreen.classList.add('hidden');
  pauseScreen.classList.remove('flex');
  hud.classList.remove('hidden');

  gameState = 'PLAYING';
  controls.lock();
  sound.setMusicEnabled(settingsConfig.musicEnabled !== false);
  sound.startMusic();
  robotSay(currentTheme.story);
}

// ============================================================================
// CÁMARA, HOTBAR, VIDA Y COMBATE
// ============================================================================
function updateCameraVisibility() {
  const btnCam = document.getElementById('btn-camera');
  if (characterConfig.viewMode === 'first_person') {
    if (playerChar) playerChar.mesh.visible = false;
    if (fpArms) fpArms.mesh.visible = true;
    btnCam.textContent = '🖐️ 1ra [V]';
  } else {
    if (playerChar) playerChar.mesh.visible = true;
    if (fpArms) fpArms.mesh.visible = false;
    btnCam.textContent = '🏃 3ra [V]';
  }
}

function toggleCameraMode() {
  characterConfig.viewMode = characterConfig.viewMode === 'first_person' ? 'third_person' : 'first_person';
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
    const lvl = weaponLevels[tid] || 1;

    const slot = document.createElement('button');
    slot.className = `w-12 h-12 md:w-14 md:h-14 rounded-xl border-2 flex flex-col items-center justify-center relative transition-all pointer-events-auto cursor-pointer ${
      active
        ? 'border-yellow-400 bg-yellow-400/25 scale-105 shadow-lg'
        : has
          ? 'border-slate-500 bg-slate-800/90 hover:border-sky-400'
          : 'border-slate-800 bg-slate-950/80 opacity-40'
    }`;
    slot.title = has ? `${def.name} (Nv.${lvl}): ${def.desc}` : `${def.name} (Bloqueado)`;
    slot.innerHTML = `
      <span class="absolute top-0.5 left-1 text-[10px] font-bold text-slate-400">${idx + 1}</span>
      <span class="text-xl md:text-2xl">${has ? def.icon : '🔒'}</span>
      ${has && lvl > 1 ? `<span class="absolute bottom-0.5 right-1 text-[9px] font-extrabold text-amber-300">Nv.${lvl}</span>` : ''}
    `;
    slot.addEventListener('click', () => equipTool(tid));
    hotbarSlotsEl.appendChild(slot);
  });
}

function updateHeartsUI() {
  const full = '❤️'.repeat(Math.max(0, hearts));
  const empty = '🖤'.repeat(Math.max(0, maxHearts - hearts));
  hudHearts.textContent = full + empty;
  hudLives.textContent = `Vidas: ${lives}`;
  hudShields.textContent = `🛡️${shields}`;
}

function triggerSuccessFX(pos = playerPos) {
  successFlash.classList.remove('opacity-0');
  successFlash.classList.add('opacity-100');
  setTimeout(() => {
    successFlash.classList.remove('opacity-100');
    successFlash.classList.add('opacity-0');
  }, 220);

  if (!scene) return;
  const colors = [0x22c55e, 0xfacc15, 0x38bdf8];
  for (let i = 0; i < 14; i++) {
    const p = new THREE.Mesh(SHARED_FX_GEO, new THREE.MeshBasicMaterial({ color: colors[i % colors.length] }));
    p.position.set(pos.x, pos.y + 1.0, pos.z);
    p.userData = {
      vx: (Math.random() - 0.5) * 6,
      vy: 2.5 + Math.random() * 4,
      vz: (Math.random() - 0.5) * 6,
      life: 0.7
    };
    scene.add(p);
    fxParticles.push(p);
  }
}

function triggerErrorFX() {
  cameraShakeTimer = 0.28;
  damageFlash.classList.remove('opacity-0');
  damageFlash.classList.add('opacity-100');
  setTimeout(() => {
    damageFlash.classList.remove('opacity-100');
    damageFlash.classList.add('opacity-0');
  }, 200);
}

function spawnAmbushEnemy() {
  if (!world || !scene) return;
  const agg = Math.random() < 0.5 ? 2 : 1;
  const mMesh = createMonsterMesh(currentTheme.monsterColor, agg);
  const spawnX = Math.max(-6, Math.min(6, playerPos.x + (Math.random() - 0.5) * 4));
  const spawnZ = playerPos.z - 5.5;
  mMesh.position.set(spawnX, playerPos.y, spawnZ);
  scene.add(mMesh);

  world.monsters.push({
    mesh: mMesh,
    aggression: agg,
    baseX: spawnX,
    baseZ: spawnZ,
    z: spawnZ,
    y: playerPos.y,
    range: 5.5,
    speed: 2.4 + agg * 0.85,
    dir: 1,
    hp: agg,
    alive: true,
    frozenTimer: 0,
    flashTimer: 0,
    shootCooldown: 1.5,
    hopPhase: 0
  });
  robotSay('⚠️ ¡Un enemigo apareció por el error! ¡Elimínalo con tu arma!');
}

function damagePlayer(amount = 1, reason = '¡Cuidado!') {
  if (invulnTimer > 0 && reason === 'monster') return;

  if (shields > 0) {
    shields--;
    updateHeartsUI();
    sound.beep();
    triggerErrorFX();
    if (reason === 'monster') invulnTimer = 1.2;
    showToast(`🛡️ ¡Tu escudo te protegió! (${reason})`, 'bg-sky-600/95 border-sky-300');
    return;
  }

  hearts = Math.max(0, hearts - amount);
  updateHeartsUI();
  sound.hurt();
  triggerErrorFX();

  if (reason === 'monster') invulnTimer = 1.2;

  if (hearts <= 0) {
    lives--;
    fallsCount++;
    if (lives <= 0) {
      triggerGameOver();
      return;
    }
    hearts = maxHearts;
    shields = 1;
    updateHeartsUI();
    respawnAtCheckpoint();
    showToast(`💔 Perdiste 1 vida · Quedan ${lives} vidas`, 'bg-rose-600/95 border-rose-300');
  } else {
    showToast(`${reason} (-1 ❤️)`, 'bg-rose-600/95 border-rose-300');
  }
}

function triggerGameOver() {
  gameState = 'PAUSED';
  sound.stopMusic();
  sound.error();
  if (document.pointerLockElement) document.exitPointerLock();
  interactPrompt.classList.add('hidden');
  hud.classList.add('hidden');
  gameoverScreen.classList.remove('hidden');
  gameoverScreen.classList.add('flex');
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

  attackTimer = 0.24;
  attackCooldown = equippedTool === 'metralleta' ? 0.14 : equippedTool === 'bazooka' ? 0.55 : 0.32;

  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  dir.normalize();

  const dmgBonus = weaponDamageBonus + ((weaponLevels[equippedTool] || 1) - 1);

  if (equippedTool === 'sword' || equippedTool === 'pickaxe') {
    sound.swordSwing();
    // Onda poderosa de espada con gran alcance y empuje
    const slashWave = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.25, 0.8),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.75 })
    );
    slashWave.position.copy(playerPos).add(new THREE.Vector3(0, 1.2, 0)).addScaledVector(dir, 1.8);
    slashWave.lookAt(slashWave.position.clone().add(dir));
    slashWave.userData = { vx: dir.x * 8, vy: 0, vz: dir.z * 8, life: 0.22 };
    scene.add(slashWave);
    fxParticles.push(slashWave);

    for (const m of world.monsters) {
      if (!m.alive) continue;
      const toM = new THREE.Vector3().subVectors(m.mesh.position, playerPos);
      toM.y = 0;
      if (toM.length() < 4.5) {
        m.agitated = true;
        m.mesh.position.addScaledVector(toM.normalize(), 1.8);
        hitMonster(m, 2 + dmgBonus);
      }
    }
  } else if (equippedTool === 'metralleta' || equippedTool === 'bazooka' || equippedTool === 'freezer') {
    if (equippedTool === 'bazooka') sound.spearThrow();
    else sound.laserShoot();

    const isBazooka = equippedTool === 'bazooka';
    const isFreeze = equippedTool === 'freezer';
    const projMesh = new THREE.Mesh(
      isBazooka ? new THREE.BoxGeometry(0.32, 0.32, 0.85) : SHARED_BOLT_GEO,
      new THREE.MeshBasicMaterial({ color: isFreeze ? 0xbae6fd : isBazooka ? 0xf97316 : 0xfacc15 })
    );
    const spawnOrigin = playerPos.clone().add(new THREE.Vector3(0, 1.35, 0)).addScaledVector(dir, 0.7);
    projMesh.position.copy(spawnOrigin);
    projMesh.lookAt(spawnOrigin.clone().add(dir));
    scene.add(projMesh);

    projectiles.push({
      mesh: projMesh,
      vel: dir.clone().multiplyScalar(isBazooka ? 22 : 34),
      life: 1.6,
      freeze: isFreeze,
      explosive: isBazooka,
      damage: (isBazooka ? 3 : 1) + dmgBonus
    });
  }
}

function hitMonster(m, dmg, freeze = false) {
  if (freeze) {
    m.frozenTimer = 5.0;
    sound.beep();
    showToast('❄️ ¡Enemigo congelado por 5s!', 'bg-sky-600/95 border-sky-300');
    return;
  }
  m.hp -= dmg;
  m.flashTimer = 0.2;
  sound.monsterHit();
  if (m.hp <= 0) {
    m.alive = false;
    triggerSuccessFX(m.mesh.position);
    scene.remove(m.mesh);
    monstersDefeated++;
    sessionCoins += 10;
    runCoinsEarned += 10;
    updateHUD();
    showToast('👾 ¡Enemigo eliminado! (+10 🪙)', 'bg-amber-600/95 border-amber-300');
  }
}

// ============================================================================
// KEYPAD, MINIJUEGOS Y POINTER LOCK
// ============================================================================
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
  sound.stopMusic();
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
  sound.startMusic();
  controls.lock();
}

function openKeypad(item) {
  activeInteractable = item;
  activeKeypadConfig = item;
  keypadInput = '';
  keypadAttempts = 0;
  gameState = 'KEYPAD';

  keypadTitle.textContent = `🔐 ${item.label.toUpperCase()}`;
  keypadRewardBadge.textContent = item.kind === 'wizard'
    ? 'Recompensa del Mago: +1 ❤️ (o +20 🪙 si estás lleno)'
    : item.rewardTool
      ? `Recompensa: ${TOOL_DEFS[item.rewardTool].icon} ${TOOL_DEFS[item.rewardTool].name} + 10 🪙`
      : item.rewardType === 'heal'
        ? 'Recompensa: +1 ❤️ / +10 🪙'
        : 'Recompensa: Abrir Puerta + 15 🪙';
  keypadQuestion.textContent = item.puzzle.question;
  keypadHintBox.classList.add('hidden');
  keypadHintBox.textContent = '';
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
    if (settingsConfig.adaptiveDifficulty) adaptiveState.recordAnswer(true);
    problemsSolved++;
    const bonusCoins = activeInteractable.rewardType === 'door' ? 15 : 10;
    sessionCoins += bonusCoins;
    runCoinsEarned += bonusCoins;
    activeInteractable.markSolved();

    if (activeInteractable.kind === 'wizard') {
      if (hearts < maxHearts) {
        healPlayer(1);
        showBigReward('🧙', '+1 CORAZÓN', 'El Mago restauró tu salud', 'border-purple-400');
      } else {
        sessionCoins += 20;
        runCoinsEarned += 20;
        showBigReward('🧙', '+20 MONEDAS', '¡Salud completa! Premio del Mago', 'border-amber-400');
      }
    } else if (activeInteractable.rewardType === 'door') {
      sound.doorOpen();
      activeInteractable.onSolve();
      showBigReward('🪙', `+${bonusCoins} MONEDAS`, '¡Puerta desbloqueada!', 'border-yellow-400');
    } else if (activeInteractable.rewardType === 'tool' && activeInteractable.rewardTool) {
      const tid = activeInteractable.rewardTool;
      unlockedTools.add(tid);
      equipTool(tid);
      healPlayer(1);
      showBigReward(TOOL_DEFS[tid].icon, TOOL_DEFS[tid].name.toUpperCase(), `+${bonusCoins} 🪙 y +1 ❤️`, 'border-emerald-400');
    } else {
      healPlayer(1);
      shields = Math.min(4, shields + 1);
      showBigReward('🪙', `+${bonusCoins} MONEDAS`, '¡+1 ❤️ Vida y +1 🛡️ Escudo!', 'border-rose-400');
    }

    updateHUD();
    triggerSuccessFX();
    closeKeypad({ relock: true });
  } else {
    keypadAttempts++;
    if (settingsConfig.adaptiveDifficulty) adaptiveState.recordAnswer(false);
    keypadInput = '';
    keypadInputDisplay.textContent = '_';
    keypadBox.classList.remove('animate-shake', 'border-slate-600');
    void keypadBox.offsetWidth;
    keypadBox.classList.add('animate-shake', 'border-red-500');

    // Después de 2 fallos, Bit-Bot da pista visual automática sin castigo excesivo
    if (keypadAttempts >= 2 && activeKeypadConfig.puzzle.hint) {
      keypadHintBox.textContent = `🤖 Bit-Bot: ${activeKeypadConfig.puzzle.hint}`;
      keypadHintBox.classList.remove('hidden');
    }
    spawnAmbushEnemy();
    damagePlayer(1, '¡Intenta de nuevo!');
  }
}

function openMinigameStation(item) {
  gameState = 'KEYPAD';
  interactPrompt.classList.add('hidden');
  if (document.pointerLockElement) document.exitPointerLock();

  minigameModal.classList.remove('hidden');
  minigameModal.classList.add('flex');

  launchMinigame(item.minigameType, {
    theme: currentTheme,
    containerEl: minigameContainer,
    robotSay,
    sound,
    onReward: (rw) => {
      if (rw.coins) { sessionCoins += rw.coins; runCoinsEarned += rw.coins; }
      if (rw.key) keysInventory[rw.key] = (keysInventory[rw.key] || 0) + 1;
      if (rw.shield) shields += rw.shield;
      if (rw.heal) healPlayer(rw.heal);
      if (rw.crystal) {
        const data = db.getData();
        data.crystals[rw.crystal] = (data.crystals[rw.crystal] || 0) + 1;
        db.save({ crystals: data.crystals });
      }
      if (rw.message) showToast(rw.message);
      updateHUD();
    },
    onClose: (won) => {
      minigameModal.classList.add('hidden');
      minigameModal.classList.remove('flex');
      if (won) {
        item.markSolved();
        if (item.onComplete) item.onComplete();
      }
      gameState = 'PLAYING';
      controls.lock();
    }
  });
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
  if (fpArms) fpArms.animate(dt, isMoving && onGround, attackTimer);

  if (characterConfig.viewMode === 'first_person') {
    camera.position.set(playerPos.x, playerPos.y + EYE_HEIGHT, playerPos.z);
  } else {
    const camDir = new THREE.Vector3();
    camera.getWorldDirection(camDir);
    const camTarget = new THREE.Vector3(playerPos.x, playerPos.y + 2.35, playerPos.z).addScaledVector(camDir, -4.4);
    camera.position.copy(camTarget);
  }

  if (cameraShakeTimer > 0) {
    cameraShakeTimer -= dt;
    camera.position.x += (Math.random() - 0.5) * 0.22;
    camera.position.y += (Math.random() - 0.5) * 0.22;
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

  // Cristales, Hongos de Vida y Portales girando
  for (const c of world.collectibles) {
    if (c.collected) continue;
    c.mesh.rotation.y += dt * 2.2;
    if (playerPos.distanceTo(c.position) < 1.8) {
      c.collected = true;
      scene.remove(c.mesh);
      sound.chestOpen();
      if (c.kind === 'mushroom') {
        lives++;
        updateHUD();
        triggerSuccessFX();
        showBigReward('🍄', '+1 VIDA EXTRA', `Ahora tienes ${lives} vidas`, 'border-emerald-400');
      } else {
        sessionCoins += c.coins;
        runCoinsEarned += c.coins;
        const data = db.getData();
        data.crystals[c.crystalType] = (data.crystals[c.crystalType] || 0) + 1;
        db.save({ crystals: data.crystals });
        updateHUD();
        showBigReward('💎', '+1 DIAMANTE CRISTAL', `+${c.coins} 🪙 Monedas extra`, 'border-cyan-400');
      }
    }
  }

  for (const p of world.portals) {
    p.rotation.z += dt * 1.4;
  }

  // Partículas FX de éxito
  for (let i = fxParticles.length - 1; i >= 0; i--) {
    const fp = fxParticles[i];
    fp.userData.life -= dt;
    fp.userData.vy -= 12 * dt;
    fp.position.x += fp.userData.vx * dt;
    fp.position.y += fp.userData.vy * dt;
    fp.position.z += fp.userData.vz * dt;
    fp.scale.setScalar(Math.max(0.01, fp.userData.life * 1.4));
    if (fp.userData.life <= 0) {
      scene.remove(fp);
      fxParticles.splice(i, 1);
    }
  }

  // IA de 4 niveles de agresividad para animales y muñequitos enemigos
  for (const m of world.monsters) {
    if (!m.alive) continue;
    const agg = m.aggression || 1;
    const dx = playerPos.x - m.mesh.position.x;
    const dz = playerPos.z - m.mesh.position.z;
    const distToPlayer = Math.hypot(dx, dz);
    const sameLevel = Math.abs(playerPos.y - m.y) < 3.2;

    if (m.frozenTimer > 0) {
      m.frozenTimer -= dt;
    } else if (agg === 6 && !m.agitated) {
      // Pájaro Bravo: tranquilo hasta que lo molestas (< 5.5m)
      m.mesh.position.y = m.y + Math.sin(elapsedSeconds * 4 + m.hopPhase) * 0.25;
      if (sameLevel && distToPlayer < 5.5) {
        m.agitated = true;
        showToast('🐦 ¡Molestaste al Pájaro! ¡Te persigue!', 'bg-amber-600/95 border-amber-300');
      }
    } else if (sameLevel && (m.agitated && agg === 6 ? distToPlayer < 18 : distToPlayer < (5 + agg * 3))) {
      // Persecución activa según agresividad
      const nx = dx / Math.max(0.01, distToPlayer);
      const nz = dz / Math.max(0.01, distToPlayer);
      const chaseSpeed = m.speed * (agg === 3 || agg === 6 ? 1.25 : 1.0);
      m.mesh.position.x += nx * chaseSpeed * dt;
      m.mesh.position.z += nz * chaseSpeed * dt;
      m.mesh.rotation.y = Math.atan2(nx, nz);

      // Nivel 1 (Rana), Nivel 3 (Avispa) y Pájaro (6) saltan/vuelan al atacar
      if (agg === 1 || agg === 3 || agg === 6) {
        m.hopPhase = (m.hopPhase || 0) + dt * (agg === 3 || agg === 6 ? 11 : 7);
        m.mesh.position.y = m.y + Math.abs(Math.sin(m.hopPhase)) * (agg === 3 || agg === 6 ? 0.95 : 0.65);
      }

      // Nivel 4 (Guardián Tirador) dispara proyectiles de energía roja
      if (agg === 4) {
        m.shootCooldown = (m.shootCooldown || 0) - dt;
        if (m.shootCooldown <= 0 && distToPlayer < 16) {
          m.shootCooldown = 2.2;
          const bolt = new THREE.Mesh(SHARED_BOLT_GEO, SHARED_ENEMY_BOLT_MAT);
          bolt.position.set(m.mesh.position.x, m.y + 1.0, m.mesh.position.z);
          const dirToP = new THREE.Vector3(dx, (playerPos.y + 1.0) - (m.y + 1.0), dz).normalize();
          scene.add(bolt);
          enemyProjectiles.push({ mesh: bolt, vel: dirToP.multiplyScalar(13), life: 2.0 });
        }
      }
    } else {
      // Patrulla en su zona
      m.mesh.position.y = m.y;
      m.mesh.position.x += m.dir * m.speed * 0.7 * dt;
      if (m.mesh.position.x > m.baseX + m.range) m.dir = -1;
      if (m.mesh.position.x < m.baseX - m.range) m.dir = 1;
      m.mesh.rotation.y = m.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    }

    if (m.flashTimer > 0) {
      m.flashTimer -= dt;
      m.mesh.scale.setScalar(1.15);
    } else {
      m.mesh.scale.setScalar(1.0);
    }

    if (distToPlayer < 1.25 && Math.abs(playerPos.y - m.y) < 1.6 && m.frozenTimer <= 0) {
      playerVel.z = 5.5;
      damagePlayer(1, 'monster');
    }
  }

  // Proyectiles enemigos
  for (let i = enemyProjectiles.length - 1; i >= 0; i--) {
    const ep = enemyProjectiles[i];
    ep.life -= dt;
    ep.mesh.position.addScaledVector(ep.vel, dt);
    const dPlayer = ep.mesh.position.distanceTo(new THREE.Vector3(playerPos.x, playerPos.y + 1.0, playerPos.z));
    if (dPlayer < 0.95) {
      scene.remove(ep.mesh);
      enemyProjectiles.splice(i, 1);
      damagePlayer(1, 'monster');
    } else if (ep.life <= 0) {
      scene.remove(ep.mesh);
      enemyProjectiles.splice(i, 1);
    }
  }

  // Proyectiles
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const p = projectiles[i];
    p.life -= dt;
    p.mesh.position.addScaledVector(p.vel, dt);

    let hit = false;
    for (const m of world.monsters) {
      if (!m.alive) continue;
      const d = p.mesh.position.distanceTo(m.mesh.position.clone().add(new THREE.Vector3(0, 0.7, 0)));
      if (d < 5.0 && m.aggression === 6) m.agitated = true;
      if (d < 1.15) {
        if (p.explosive) {
          // Explosión de área de la Bazooca
          triggerSuccessFX(p.mesh.position);
          cameraShakeTimer = 0.22;
          for (const target of world.monsters) {
            if (!target.alive) continue;
            if (target.mesh.position.distanceTo(p.mesh.position) < 5.0) {
              target.agitated = true;
              hitMonster(target, p.damage);
            }
          }
        } else {
          m.agitated = true;
          hitMonster(m, p.damage, p.freeze);
        }
        hit = true;
        break;
      }
    }
    if (hit || p.life <= 0) {
      scene.remove(p.mesh);
      projectiles.splice(i, 1);
    }
  }

  // Checkpoints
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

  // Proximidad interactuable
  let nearest = null;
  let minDist = INTERACT_DISTANCE;
  for (const item of world.interactables) {
    if (item.solved) continue;
    if (item.orb) item.orb.rotation.y += dt * 2.0;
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
    const ikey = formatKeyLabel(settingsConfig.keybinds?.interact || 'KeyF');
    interactText.textContent = `Presiona [${ikey}] · ${nearest.label}`;
  } else {
    crosshair.classList.remove('bg-emerald-400', 'w-4', 'h-4');
    crosshair.classList.add('bg-white', 'w-3', 'h-3');
    interactPrompt.classList.add('hidden');
    interactPrompt.classList.remove('flex');
  }

  // Victoria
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
  if (gameState !== 'PLAYING' || !world) return false;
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
  if (!nearest) return false;

  if (nearest.kind === 'math_pedestal' || nearest.kind === 'wizard') {
    openKeypad(nearest);
  } else if (nearest.kind === 'minigame') {
    openMinigameStation(nearest);
  } else if (nearest.kind === 'key_door') {
    if ((keysInventory[nearest.requiredKey] || 0) > 0) {
      keysInventory[nearest.requiredKey]--;
      sound.doorOpen();
      nearest.markSolved();
      world.animatedDoors.push({ collider: nearest.doorCollider, targetY: nearest.targetY, speed: 5.5 });
      updateHUD();
      showBigReward('🔓', '¡SALA SECRETA!', 'Busca el Cristal en lo alto', 'border-purple-400');
    } else {
      sound.error();
      const kName = nearest.requiredKey === 'gold' ? 'Llave Dorada (Sala Entrenamiento)' : 'Llave Azul (Puente Numérico o Tienda)';
      robotSay(`Necesitas una ${kName} para abrir esta puerta.`);
      showToast(`🔒 Requiere ${kName}`, 'bg-amber-600/95 border-amber-300');
    }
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
  return true;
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
  sound.stopMusic();
  sound.victory();
  spawnConfetti();

  if (document.pointerLockElement) document.exitPointerLock();
  interactPrompt.classList.add('hidden');
  hud.classList.add('hidden');

  const starsCount = fallsCount <= 1 && hintsUsed <= 2 ? 3 : fallsCount <= 4 ? 2 : 1;
  await db.save({
    coins: sessionCoins,
    purchasedWeapons: Array.from(unlockedTools)
  });
  await db.recordWorldCompletion(currentWorldId, {
    stars: starsCount,
    timeSeconds: elapsedSeconds,
    problemsSolved,
    monstersDefeated,
    coinsEarned: 30
  });

  document.getElementById('victory-avatar-name').textContent = characterConfig.avatarName || 'Liam';
  document.getElementById('victory-world-name').textContent = `${currentTheme.icon} ${currentTheme.name}`;
  document.getElementById('victory-stars').textContent = '⭐'.repeat(starsCount);
  document.getElementById('victory-time').textContent = formatTime(elapsedSeconds);
  document.getElementById('victory-coins').textContent = `+${runCoinsEarned + 30} 🪙`;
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
  hudCoins.textContent = String(sessionCoins);
  hudKeys.textContent = `A:${keysInventory.blue} D:${keysInventory.gold}`;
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

  // Configuraciones
  document.getElementById('btn-menu-settings').addEventListener('click', openSettings);
  document.getElementById('btn-hud-settings').addEventListener('click', () => { pauseGame(); openSettings(); });
  document.getElementById('btn-pause-settings').addEventListener('click', openSettings);
  document.getElementById('btn-close-settings').addEventListener('click', () => {
    sound.beep();
    db.save({ settings: settingsConfig });
    settingsModal.classList.add('hidden');
    settingsModal.classList.remove('flex');
    applyMinimapVisibility();
  });
  document.getElementById('toggle-minimap').addEventListener('click', () => {
    settingsConfig.showMinimap = !settingsConfig.showMinimap;
    sound.beep();
    applyMinimapVisibility();
    renderSettingsModal();
  });
  document.getElementById('toggle-adaptive').addEventListener('click', () => {
    settingsConfig.adaptiveDifficulty = !settingsConfig.adaptiveDifficulty;
    sound.beep();
    renderSettingsModal();
  });
  document.getElementById('toggle-sound').addEventListener('click', () => {
    sound.toggleMute();
    renderSettingsModal();
  });
  document.getElementById('toggle-music').addEventListener('click', () => {
    settingsConfig.musicEnabled = !(settingsConfig.musicEnabled !== false);
    sound.setMusicEnabled(settingsConfig.musicEnabled);
    db.save({ settings: settingsConfig });
    sound.beep();
    renderSettingsModal();
  });
  document.getElementById('btn-reset-keybinds').addEventListener('click', () => {
    settingsConfig.keybinds = { ...DEFAULT_SETTINGS.keybinds };
    listeningKeybind = null;
    db.save({ settings: settingsConfig });
    sound.beep();
    renderSettingsModal();
  });
  document.querySelectorAll('.age-btn').forEach((b) => {
    b.addEventListener('click', () => {
      settingsConfig.ageGroup = b.dataset.age;
      adaptiveState.setAgeGroup(settingsConfig.ageGroup);
      sound.beep();
      renderSettingsModal();
    });
  });
  document.querySelectorAll('.tsize-btn').forEach((b) => {
    b.addEventListener('click', () => {
      settingsConfig.textSize = b.dataset.tsize;
      applyTextSize();
      db.save({ settings: settingsConfig });
      sound.beep();
      renderSettingsModal();
    });
  });

  // Tienda y Minijuegos
  document.getElementById('btn-open-shop').addEventListener('click', openShop);
  document.getElementById('btn-close-shop').addEventListener('click', () => {
    shopModal.classList.add('hidden');
    shopModal.classList.remove('flex');
    resumeGame();
  });
  document.getElementById('btn-close-minigame').addEventListener('click', () => {
    minigameModal.classList.add('hidden');
    minigameModal.classList.remove('flex');
    gameState = 'PAUSED';
    pauseScreen.classList.remove('hidden');
    pauseScreen.classList.add('flex');
  });

  // Taller de Héroe 3D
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

  // Mapa, Jugar, Pausa, Victoria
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
    settingsConfig = structuredClone(DEFAULT_SETTINGS);
    refreshMenuUI();
    renderWorldMap();
    rebuildMenuPreview();
    sound.beep();
  });

  document.getElementById('btn-camera').addEventListener('click', toggleCameraMode);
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

  document.getElementById('btn-gameover-retry').addEventListener('click', () => startWorld(currentWorldId));
  document.getElementById('btn-gameover-menu').addEventListener('click', () => {
    gameoverScreen.classList.add('hidden');
    gameoverScreen.classList.remove('flex');
    refreshMenuUI();
    startScreen.classList.remove('hidden');
    gameState = 'MENU';
  });

  document.getElementById('btn-next-world').addEventListener('click', () => startWorld(Math.min(20, currentWorldId + 1)));
  document.getElementById('btn-play-again').addEventListener('click', () => startWorld(currentWorldId));
  document.getElementById('btn-victory-menu').addEventListener('click', () => {
    victoryScreen.classList.add('hidden');
    victoryScreen.classList.remove('flex');
    refreshMenuUI();
    startScreen.classList.remove('hidden');
    gameState = 'MENU';
  });

  // Keypad y Pista del Robot
  document.getElementById('btn-keypad-hint').addEventListener('click', () => {
    if (!activeKeypadConfig?.puzzle?.hint) return;
    hintsUsed++;
    sound.beep();
    keypadHintBox.textContent = `🤖 Bit-Bot: ${activeKeypadConfig.puzzle.hint}`;
    keypadHintBox.classList.remove('hidden');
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
      if (document.pointerLockElement !== renderer.domElement) {
        controls.lock();
      } else {
        performAttack();
      }
    }
  });

  window.addEventListener('keydown', (e) => {
    // Capturar tecla personalizada en Configuraciones
    if (listeningKeybind) {
      e.preventDefault();
      if (e.code !== 'Escape') {
        if (!settingsConfig.keybinds) settingsConfig.keybinds = { ...DEFAULT_SETTINGS.keybinds };
        settingsConfig.keybinds[listeningKeybind] = e.code;
        db.save({ settings: settingsConfig });
        sound.beep();
      }
      listeningKeybind = null;
      renderSettingsModal();
      return;
    }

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

    const kb = settingsConfig.keybinds || DEFAULT_SETTINGS.keybinds;

    if (e.code === kb.interact) {
      tryInteract();
      return;
    }
    if (e.code === kb.respawn) {
      respawnAtCheckpoint();
      showToast('🔄 Regresaste al Checkpoint', 'bg-sky-600/95 border-sky-300');
      return;
    }
    if (e.code === kb.camera) {
      toggleCameraMode();
      return;
    }
    if (e.code === kb.shop) {
      openShop();
      return;
    }
    if (e.code === kb.attack) {
      performAttack();
      return;
    }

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
    drawMinimap();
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

async function bootstrap() {
  initThree();
  const saved = await db.init();
  characterConfig = saved.character || structuredClone(DEFAULT_CHARACTER);
  settingsConfig = saved.settings || structuredClone(DEFAULT_SETTINGS);
  currentWorldId = saved.currentWorld || 1;
  currentTheme = getThemeById(currentWorldId);
  adaptiveState.setAgeGroup(settingsConfig.ageGroup);
  applyTextSize();

  refreshMenuUI();
  rebuildMenuPreview();
  setupEventListeners();
  requestAnimationFrame(animate);
}

bootstrap();
