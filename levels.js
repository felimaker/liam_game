import * as THREE from 'three';
import {
  createMonsterMesh,
  createCrystalMesh,
  createPortalMesh,
  createMushroomMesh,
  createWizardMesh,
  TOOL_DEFS
} from './character.js';

/**
 * levels.js
 * Mundos amplios (22x22 por sección) con menor ruido visual,
 * balizas luminosas de camino que indican hacia dónde avanzar,
 * cristales/diamantes en zonas de reto (plataformas altas y salas secretas),
 * puertas matemáticas y jefe final.
 */

const textureCache = new Map();

export function createStudTexture(hexColor, repeatX = 1, repeatY = 1) {
  const key = `${hexColor}_${repeatX}_${repeatY}`;
  if (textureCache.has(key)) return textureCache.get(key);

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = hexColor;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.14)';
  ctx.lineWidth = 4;
  ctx.strokeRect(0, 0, size, size);

  const positions = [32, 96];
  for (const cx of positions) {
    for (const cy of positions) {
      ctx.beginPath();
      ctx.arc(cx + 2, cy + 3, 18, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx, cy, 17, 0, Math.PI * 2);
      ctx.fillStyle = hexColor;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx - 3, cy - 3, 13, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cx, cy, 17, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  texture.colorSpace = THREE.SRGBColorSpace;

  textureCache.set(key, texture);
  return texture;
}

export function createSignMesh(text, {
  width = 4.6,
  height = 1.4,
  bgColor = '#0f172a',
  borderColor = '#facc15',
  textColor = '#fef08a',
  fontSize = 54
} = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);

  ctx.fillStyle = textColor;
  ctx.font = `bold ${fontSize}px "Fredoka", Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 2);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  return new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide })
  );
}

function createBlock(scene, colliders, { x, y, z, w, h, d, color, emissive = null, emissiveIntensity = 0.25, transparent = false, opacity = 1 }) {
  const repX = Math.max(1, Math.round(w / 2));
  const repZ = Math.max(1, Math.round(Math.max(d, h) / 2));
  const tex = createStudTexture(color, repX, repZ);

  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.45,
    metalness: 0.08,
    transparent,
    opacity
  });
  if (emissive) {
    mat.emissive = new THREE.Color(emissive);
    mat.emissiveIntensity = emissiveIntensity;
  }

  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);

  const collider = {
    mesh,
    minX: x - w / 2, maxX: x + w / 2,
    minY: y - h / 2, maxY: y + h / 2,
    minZ: z - d / 2, maxZ: z + d / 2,
    active: true,
    w, h, d
  };
  colliders.push(collider);
  return collider;
}

function createClouds(scene) {
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  for (let i = 0; i < 12; i++) {
    const cloud = new THREE.Group();
    [
      { x: 0, y: 0, z: 0, w: 7, h: 1.6, d: 4 },
      { x: -2.4, y: 0.5, z: 0.3, w: 3.5, h: 1.4, d: 2.8 },
      { x: 2.4, y: 0.4, z: -0.2, w: 3.8, h: 1.3, d: 2.9 }
    ].forEach((p) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(p.w, p.h, p.d), cloudMat);
      m.position.set(p.x, p.y, p.z);
      cloud.add(m);
    });
    cloud.position.set((i % 2 === 0 ? -1 : 1) * (24 + (i % 3) * 6), 24 + (i % 3) * 3, -i * 24);
    scene.add(cloud);
  }
}

/**
 * Crea balizas luminosas en el suelo que guían visualmente hacia la siguiente puerta/camino.
 */
function createPathBeacons(scene, { x, y, zStart, zEnd, color = 0x22c55e }) {
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.72 });
  for (let z = zStart - 3; z > zEnd + 3; z -= 5.5) {
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.9, 4), mat);
    arrow.rotation.x = -Math.PI / 2;
    arrow.position.set(x, y + 0.08, z);
    scene.add(arrow);
  }
}

function createCheckpoint(scene, checkpoints, { x, y, z, sectionNum }) {
  const mat = new THREE.MeshStandardMaterial({
    map: createStudTexture('#94a3b8', 1, 1),
    roughness: 0.4
  });
  const pad = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.25, 3.0), mat);
  pad.position.set(x, y + 0.125, z);
  pad.receiveShadow = true;
  scene.add(pad);

  const cp = {
    sectionNum,
    position: new THREE.Vector3(x, y, z),
    spawnPos: new THREE.Vector3(x, y + 1.4, z),
    activated: false,
    activate() {
      if (this.activated) return false;
      this.activated = true;
      mat.map = createStudTexture('#10b981', 1, 1);
      mat.emissive = new THREE.Color(0x10b981);
      mat.emissiveIntensity = 0.45;
      mat.needsUpdate = true;
      return true;
    }
  };
  checkpoints.push(cp);
  return cp;
}

function createMathPedestal(scene, interactables, { x, y, z, id, label, color = '#0ea5e9', puzzle, rewardType = 'door', rewardTool = null, onSolve }) {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(1.05, 1.3, 1.05),
    new THREE.MeshStandardMaterial({ map: createStudTexture('#334155', 1, 1), roughness: 0.5 })
  );
  base.position.y = 0.65;
  base.castShadow = true;
  group.add(base);

  const screenMat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.7 });
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.2, 0.72), screenMat);
  screen.position.y = 1.38;
  screen.rotation.x = 0.22;
  group.add(screen);

  // Solo un icono flotante limpio (sin exceso de letreros)
  const orb = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.42, 0.42),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.55 })
  );
  orb.position.y = 2.05;
  group.add(orb);

  scene.add(group);

  const item = {
    kind: 'math_pedestal',
    id, label, puzzle, rewardType, rewardTool, orb,
    position: new THREE.Vector3(x, y + 1.2, z),
    solved: false,
    onSolve,
    markSolved() {
      this.solved = true;
      screenMat.color.setHex(0x22c55e);
      screenMat.emissive.setHex(0x16a34a);
      orb.material.color.setHex(0x22c55e);
    }
  };
  interactables.push(item);
  return item;
}

function createMinigameStation(scene, interactables, { x, y, z, minigameType, label, color = '#a855f7', onComplete }) {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  const pillar = new THREE.Mesh(
    new THREE.BoxGeometry(1.2, 1.45, 1.2),
    new THREE.MeshStandardMaterial({ map: createStudTexture(color, 1, 1), emissive: color, emissiveIntensity: 0.28 })
  );
  pillar.position.y = 0.725;
  pillar.castShadow = true;
  group.add(pillar);

  const orb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.48, 0),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xeab308, emissiveIntensity: 0.65 })
  );
  orb.position.y = 1.95;
  group.add(orb);

  scene.add(group);

  const item = {
    kind: 'minigame',
    minigameType,
    label,
    orb,
    position: new THREE.Vector3(x, y + 1.2, z),
    solved: false,
    onComplete,
    markSolved() {
      this.solved = true;
      orb.material.color.setHex(0x22c55e);
      orb.material.emissive.setHex(0x16a34a);
    }
  };
  interactables.push(item);
  return item;
}

function createSecretRoom(scene, colliders, interactables, collectibles, theme, { side = 'right', zCenter, floorY, requiredKey }) {
  const dir = side === 'right' ? 1 : -1;
  const roomX = dir * 18.0;

  createBlock(scene, colliders, { x: roomX, y: floorY - 1, z: zCenter, w: 12, h: 2, d: 11, color: '#4c1d95' });
  createBlock(scene, colliders, { x: roomX + dir * 6, y: floorY + 5, z: zCenter, w: 1.2, h: 12, d: 11, color: theme.wallColor });
  createBlock(scene, colliders, { x: roomX, y: floorY + 5, z: zCenter - 5.5, w: 12, h: 12, d: 1.2, color: theme.wallColor });
  createBlock(scene, colliders, { x: roomX, y: floorY + 5, z: zCenter + 5.5, w: 12, h: 12, d: 1.2, color: theme.wallColor });

  const doorColor = requiredKey === 'gold' ? '#facc15' : '#38bdf8';
  const keyLabel = requiredKey === 'gold' ? 'Llave Dorada 🗝️' : 'Llave Azul 🗝️';
  const secretDoor = createBlock(scene, colliders, {
    x: dir * 11.6, y: floorY + 2.2, z: zCenter, w: 0.8, h: 4.4, d: 4.2,
    color: doorColor, emissive: doorColor, emissiveIntensity: 0.4
  });

  interactables.push({
    kind: 'key_door',
    requiredKey,
    label: `Abrir Sala Secreta (${keyLabel})`,
    position: new THREE.Vector3(dir * 10.2, floorY + 1.2, zCenter),
    solved: false,
    doorCollider: secretDoor,
    targetY: floorY + 7.2,
    markSolved() { this.solved = true; }
  });

  // Cristal difícil: requiere subir 2 bloques dentro de la sala secreta
  createBlock(scene, colliders, { x: roomX + dir * 1.5, y: floorY + 0.6, z: zCenter + 2.2, w: 2.2, h: 1.2, d: 2.2, color: '#a855f7' });
  createBlock(scene, colliders, { x: roomX + dir * 3.0, y: floorY + 1.5, z: zCenter - 1.5, w: 2.2, h: 3.0, d: 2.2, color: '#facc15' });

  const crystalType = requiredKey === 'gold' ? 'sub' : 'add';
  const cMesh = createCrystalMesh(requiredKey === 'gold' ? 0xfacc15 : 0x38bdf8);
  cMesh.position.set(roomX + dir * 3.0, floorY + 3.8, zCenter - 1.5);
  scene.add(cMesh);
  collectibles.push({
    kind: 'crystal',
    crystalType,
    coins: 35,
    mesh: cMesh,
    position: cMesh.position,
    collected: false
  });
}

function createSealedDoorWall(scene, colliders, theme, { z, floorY, doorPuzzle, doorTitle, animatedDoors, interactables }) {
  // Muros altos a los lados y dintel para corredor de 22 de ancho
  createBlock(scene, colliders, { x: -6.8, y: floorY + 6.5, z, w: 8.4, h: 13, d: 1.4, color: theme.wallColor });
  createBlock(scene, colliders, { x: 6.8, y: floorY + 6.5, z, w: 8.4, h: 13, d: 1.4, color: theme.wallColor });
  createBlock(scene, colliders, { x: 0, y: floorY + 8.7, z, w: 5.2, h: 8.6, d: 1.4, color: theme.wallColor });

  const door = createBlock(scene, colliders, {
    x: 0, y: floorY + 2.2, z, w: 5.2, h: 4.4, d: 0.7,
    color: theme.doorColor, emissive: theme.doorColor, emissiveIntensity: 0.35
  });

  // Cartel único y claro justo encima de la puerta
  const sign = createSignMesh(doorPuzzle.question, {
    width: 4.8, height: 1.45, borderColor: theme.accentColor, fontSize: 58
  });
  sign.position.set(0, floorY + 5.5, z + 0.85);
  scene.add(sign);

  createMathPedestal(scene, interactables, {
    x: 3.6, y: floorY, z: z + 2.4,
    id: `door_${z}`,
    label: doorTitle,
    color: theme.doorColor,
    puzzle: doorPuzzle,
    rewardType: 'door',
    onSolve: () => {
      animatedDoors.push({ collider: door, targetY: floorY + 7.2, speed: 6.0 });
    }
  });

  return door;
}

export function buildThemedWorld(scene, theme, puzzles) {
  const colliders = [];
  const interactables = [];
  const checkpoints = [];
  const animatedDoors = [];
  const monsters = [];
  const collectibles = [];
  const portals = [];

  createClouds(scene);

  const SECTION_LEN = 22;
  const CORRIDOR_W = 22;
  const WALL_H = 14;

  const toolRewards = [
    { tool: 'sword',      type: 'tool', label: 'Espada Destructora' },
    { tool: null,         type: 'heal', label: 'Poción de Vida (+1 ❤️)' },
    { tool: 'metralleta', type: 'tool', label: 'Metralleta Rápida' },
    { tool: 'pickaxe',    type: 'tool', label: 'Pico de Cristal' },
    { tool: null,         type: 'heal', label: 'Poción de Vida (+1 ❤️)' },
    { tool: 'bazooka',    type: 'tool', label: 'Bazooca Explosiva' },
    { tool: null,         type: 'heal', label: 'Escudo Extra (+1 🛡️)' },
    { tool: 'freezer',    type: 'tool', label: 'Congelador Numérico' },
    { tool: null,         type: 'heal', label: 'Poción de Vida (+1 ❤️)' },
    { tool: null,         type: 'heal', label: 'Carga Energía (+1 ❤️)' },
    { tool: 'metralleta', type: 'tool', label: 'Mejora Metralleta (+15 🪙)' },
    { tool: 'pickaxe',    type: 'tool', label: 'Pico Reforzado (+15 🪙)' },
    { tool: null,         type: 'heal', label: 'Poción de Vida (+1 ❤️)' },
    { tool: 'bazooka',    type: 'tool', label: 'Mejora Bazooca (+15 🪙)' },
    { tool: null,         type: 'heal', label: 'Poción de Vida (+1 ❤️)' },
    { tool: null,         type: 'heal', label: 'Tesoro Monedas (+20 🪙)' }
  ];

  let toolIdx = 0;
  let doorIdx = 0;

  for (let sec = 1; sec <= 10; sec++) {
    const zStart = 10 - (sec - 1) * SECTION_LEN;
    const zEnd = zStart - SECTION_LEN;
    const zMid = (zStart + zEnd) / 2;
    const floorY = (sec - 1) * 0.4;

    if (sec === 2 || sec === 8) {
      createBlock(scene, colliders, { x: 0, y: floorY - 1, z: zStart - 3.5, w: CORRIDOR_W, h: 2, d: 7, color: theme.floorColor });
      createBlock(scene, colliders, { x: -2.4, y: floorY - 0.3, z: zMid + 2.2, w: 4.2, h: 1, d: 4.2, color: theme.accentColor });
      createBlock(scene, colliders, { x: 2.4, y: floorY - 0.1, z: zMid - 2.6, w: 4.2, h: 1, d: 4.2, color: theme.accentColor });
      createBlock(scene, colliders, { x: 0, y: floorY - 1, z: zEnd + 4.0, w: CORRIDOR_W, h: 2, d: 8, color: theme.floorColor });

      const hazard = new THREE.Mesh(
        new THREE.PlaneGeometry(CORRIDOR_W, 12),
        new THREE.MeshStandardMaterial({
          map: createStudTexture(theme.hazardColor, 5, 3),
          emissive: theme.hazardColor,
          emissiveIntensity: 0.6
        })
      );
      hazard.rotation.x = -Math.PI / 2;
      hazard.position.set(0, floorY - 4.5, zMid);
      scene.add(hazard);
    } else {
      createBlock(scene, colliders, {
        x: 0, y: floorY - 1, z: zMid, w: CORRIDOR_W, h: 2, d: SECTION_LEN, color: theme.floorColor
      });
      createPathBeacons(scene, { x: 0, y: floorY, zStart, zEnd, color: 0x22c55e });
    }

    // Muros laterales (con abertura para Salas Secretas en 3 y 7)
    if (sec === 3) {
      createBlock(scene, colliders, { x: -CORRIDOR_W / 2 - 0.6, y: floorY + WALL_H / 2 - 1, z: zMid, w: 1.2, h: WALL_H, d: SECTION_LEN, color: theme.wallColor });
      createBlock(scene, colliders, { x: CORRIDOR_W / 2 + 0.6, y: floorY + WALL_H / 2 - 1, z: zMid + 6.5, w: 1.2, h: WALL_H, d: 9, color: theme.wallColor });
      createBlock(scene, colliders, { x: CORRIDOR_W / 2 + 0.6, y: floorY + WALL_H / 2 - 1, z: zMid - 6.5, w: 1.2, h: WALL_H, d: 9, color: theme.wallColor });
      createSecretRoom(scene, colliders, interactables, collectibles, theme, { side: 'right', zCenter: zMid, floorY, requiredKey: 'blue' });
    } else if (sec === 7) {
      createBlock(scene, colliders, { x: CORRIDOR_W / 2 + 0.6, y: floorY + WALL_H / 2 - 1, z: zMid, w: 1.2, h: WALL_H, d: SECTION_LEN, color: theme.wallColor });
      createBlock(scene, colliders, { x: -CORRIDOR_W / 2 - 0.6, y: floorY + WALL_H / 2 - 1, z: zMid + 6.5, w: 1.2, h: WALL_H, d: 9, color: theme.wallColor });
      createBlock(scene, colliders, { x: -CORRIDOR_W / 2 - 0.6, y: floorY + WALL_H / 2 - 1, z: zMid - 6.5, w: 1.2, h: WALL_H, d: 9, color: theme.wallColor });
      createSecretRoom(scene, colliders, interactables, collectibles, theme, { side: 'left', zCenter: zMid, floorY, requiredKey: 'gold' });
    } else {
      createBlock(scene, colliders, { x: -CORRIDOR_W / 2 - 0.6, y: floorY + WALL_H / 2 - 1, z: zMid, w: 1.2, h: WALL_H, d: SECTION_LEN, color: theme.wallColor });
      createBlock(scene, colliders, { x: CORRIDOR_W / 2 + 0.6, y: floorY + WALL_H / 2 - 1, z: zMid, w: 1.2, h: WALL_H, d: SECTION_LEN, color: theme.wallColor });
    }

    if (sec >= 2) {
      createCheckpoint(scene, checkpoints, { x: 0, y: floorY, z: zStart - 2.0, sectionNum: sec });
    }

    // Pedestales bien espaciados a los lados
    const pedestalsInSec = sec === 2 || sec === 9 ? 1 : sec === 10 ? 0 : 2;
    for (let p = 0; p < pedestalsInSec && toolIdx < 16; p++) {
      const rw = toolRewards[toolIdx];
      const pz = puzzles.tools[toolIdx];
      toolIdx++;

      const px = p === 0 ? -7.2 : 7.2;
      const pPosZ = (sec === 2 || sec === 8) ? zEnd + 5.5 : zMid + (p === 0 ? 3.2 : -2.5);

      createMathPedestal(scene, interactables, {
        x: px, y: floorY, z: pPosZ,
        id: `tool_${sec}_${p}`,
        label: rw.label,
        color: rw.tool ? '#f59e0b' : '#ec4899',
        puzzle: pz,
        rewardType: rw.type,
        rewardTool: rw.tool,
        onSolve: () => {}
      });
    }

    // Estaciones de Minijuegos (espaciadas al centro/lado)
    if (sec === 1) {
      createMinigameStation(scene, interactables, { x: -4.0, y: floorY, z: zMid - 1.5, minigameType: 'training', label: '🎯 Sala Entrenamiento', color: '#f59e0b' });
    } else if (sec === 3) {
      createMinigameStation(scene, interactables, { x: 4.5, y: floorY, z: zMid + 3.0, minigameType: 'sequence', label: '🌉 Puente Numérico', color: '#0ea5e9' });
    } else if (sec === 5) {
      createMinigameStation(scene, interactables, { x: -4.2, y: floorY, z: zMid + 1.5, minigameType: 'deduction', label: '🕵️ Cofres Lógicos', color: '#a855f7' });
    } else if (sec === 6) {
      createMinigameStation(scene, interactables, { x: 4.2, y: floorY, z: zMid + 2.5, minigameType: 'balance', label: '⚖️ Balanza Matemática', color: '#eab308' });
    } else if (sec === 7) {
      createMinigameStation(scene, interactables, { x: -4.5, y: floorY, z: zMid + 3.0, minigameType: 'memory', label: '🧠 Memoria Matemática', color: '#10b981' });
    } else if (sec === 9) {
      createMinigameStation(scene, interactables, { x: 4.2, y: floorY, z: zMid + 2.0, minigameType: 'potions', label: '⚗️ Lab. de Pociones', color: '#f43f5e' });
    }

    // Puertas principales (2, 4, 6, 8)
    if (sec % 2 === 0 && sec < 10 && doorIdx < 4) {
      const doorPuzzle = puzzles.doors[doorIdx];
      doorIdx++;
      createSealedDoorWall(scene, colliders, theme, {
        z: zEnd + 0.8,
        floorY,
        doorPuzzle,
        doorTitle: `Puerta Sección ${sec}`,
        animatedDoors,
        interactables
      });
    }

    // Barrera de Cristal en Sección 4 (requiere Pico de Cristal)
    if (sec === 4) {
      const barCol = createBlock(scene, colliders, {
        x: 0, y: floorY + 2.2, z: zMid + 3.0, w: 5.2, h: 4.4, d: 0.8,
        color: '#22d3ee', emissive: '#0891b2', emissiveIntensity: 0.45, transparent: true, opacity: 0.8
      });
      createBlock(scene, colliders, { x: -6.8, y: floorY + 6.5, z: zMid + 3.0, w: 8.4, h: 13, d: 1.2, color: theme.wallColor });
      createBlock(scene, colliders, { x: 6.8, y: floorY + 6.5, z: zMid + 3.0, w: 8.4, h: 13, d: 1.2, color: theme.wallColor });
      createBlock(scene, colliders, { x: 0, y: floorY + 8.7, z: zMid + 3.0, w: 5.2, h: 8.6, d: 1.2, color: theme.wallColor });

      interactables.push({
        kind: 'tool_locked',
        requiredTool: 'pickaxe',
        label: `Romper Barrera (${TOOL_DEFS.pickaxe.name})`,
        position: new THREE.Vector3(0, floorY + 1.2, zMid + 3.0),
        solved: false,
        onOpen: () => {
          barCol.active = false;
          scene.remove(barCol.mesh);
        },
        markSolved() { this.solved = true; }
      });
    }

    // Sección 10: Arena del Jefe Final
    if (sec === 10) {
      const bossDoor = createBlock(scene, colliders, {
        x: 0, y: floorY + 2.2, z: zEnd + 0.8, w: 5.2, h: 4.4, d: 0.7,
        color: '#ef4444', emissive: '#b91c1c', emissiveIntensity: 0.4
      });
      createBlock(scene, colliders, { x: -6.8, y: floorY + 6.5, z: zEnd + 0.8, w: 8.4, h: 13, d: 1.4, color: theme.wallColor });
      createBlock(scene, colliders, { x: 6.8, y: floorY + 6.5, z: zEnd + 0.8, w: 8.4, h: 13, d: 1.4, color: theme.wallColor });
      createBlock(scene, colliders, { x: 0, y: floorY + 8.7, z: zEnd + 0.8, w: 5.2, h: 8.6, d: 1.4, color: theme.wallColor });

      createMinigameStation(scene, interactables, {
        x: 0, y: floorY, z: zMid + 1.0,
        minigameType: 'boss',
        label: `${theme.bossIcon} Enfrentar a ${theme.bossName}`,
        color: '#ef4444',
        onComplete: () => {
          animatedDoors.push({ collider: bossDoor, targetY: floorY + 7.2, speed: 5.5 });
        }
      });
    }

    // Magos Sabios (Secciones 3 y 8): dan ❤️ o 🪙 si ya tienes vida completa
    if (sec === 3 || sec === 8) {
      const wiz = createWizardMesh();
      const wx = sec === 3 ? -7.5 : 7.5;
      const wz = zMid - 4.0;
      wiz.position.set(wx, floorY, wz);
      scene.add(wiz);

      interactables.push({
        kind: 'wizard',
        label: '🧙 Hablar con el Mago Sabio',
        puzzle: puzzles.tools[(sec * 2) % puzzles.tools.length],
        position: new THREE.Vector3(wx, floorY + 1.2, wz),
        solved: false,
        markSolved() { this.solved = true; }
      });
    }

    // Hongo Único de Vida Extra (difícil de alcanzar en torre alta de la Sección 6)
    if (sec === 6) {
      createBlock(scene, colliders, { x: -7.5, y: floorY + 1.0, z: zMid - 3.5, w: 2.2, h: 2.0, d: 2.2, color: '#ef4444' });
      createBlock(scene, colliders, { x: -7.5, y: floorY + 2.2, z: zMid - 6.5, w: 2.2, h: 4.4, d: 2.2, color: '#facc15' });
      const mush = createMushroomMesh();
      mush.position.set(-7.5, floorY + 4.4, zMid - 6.5);
      scene.add(mush);
      collectibles.push({
        kind: 'mushroom',
        mesh: mush,
        position: mush.position,
        collected: false
      });
    }

    // Animales, Zombies, Pájaros Bravos y Muñequitos enemigos
    const enemySections = { 2: 1, 3: 2, 4: 6, 5: 5, 6: 3, 7: 6, 8: 4, 9: 5 };
    if (enemySections[sec]) {
      const agg = enemySections[sec];
      const mMesh = createMonsterMesh(theme.monsterColor, agg);
      const mz = zMid - 2.5;
      mMesh.position.set(0, floorY, mz);
      scene.add(mMesh);

      monsters.push({
        mesh: mMesh,
        aggression: agg, // 1: Rana, 2: Lobo, 3: Avispa, 4: Tirador, 5: Zombie, 6: Pájaro Bravo
        baseX: 0,
        baseZ: mz,
        z: mz,
        y: floorY,
        range: 6.5,
        speed: agg === 6 ? 5.2 : agg === 5 ? 3.2 : 2.2 + agg * 0.85,
        dir: sec % 2 === 0 ? 1 : -1,
        hp: agg === 1 ? 1 : agg === 4 ? 3 : 2,
        alive: true,
        agitated: agg !== 6, // Los pájaros empiezan tranquilos hasta que los molestan
        frozenTimer: 0,
        flashTimer: 0,
        shootCooldown: 1.5,
        hopPhase: Math.random() * Math.PI * 2
      });
    }
  }

  // Plataforma Final + Portal Matemático de Victoria
  const finalFloorY = 9 * 0.4;
  const finalZ = 10 - 10 * SECTION_LEN - 4;
  createBlock(scene, colliders, { x: 0, y: finalFloorY - 1, z: finalZ, w: CORRIDOR_W, h: 2, d: 12, color: theme.accentColor });
  createBlock(scene, colliders, { x: 0, y: finalFloorY + 6, z: finalZ - 6, w: CORRIDOR_W + 2, h: 14, d: 1.5, color: theme.wallColor });

  const portal = createPortalMesh(0xa855f7);
  portal.position.set(0, finalFloorY + 2.0, finalZ - 2.0);
  scene.add(portal);
  portals.push(portal);

  return {
    colliders,
    interactables,
    checkpoints,
    animatedDoors,
    monsters,
    collectibles,
    portals,
    victoryZone: {
      minX: -2.8, maxX: 2.8,
      minY: finalFloorY - 0.5, maxY: finalFloorY + 4.5,
      minZ: finalZ - 4.0, maxZ: finalZ + 0.5
    },
    initialSpawn: new THREE.Vector3(0, 1.8, 7.0)
  };
}
