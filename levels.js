import * as THREE from 'three';
import { createMonsterMesh, createCrystalMesh, createPortalMesh, TOOL_DEFS } from './character.js';

/**
 * levels.js
 * Generador de mundos de 10 secciones cerradas (anti-salto) con:
 *  - 5 puertas matemáticas principales
 *  - Pedestales de herramientas/vida
 *  - Estaciones de Minijuegos y Métodos Lógicos
 *  - Habitaciones Secretas con llaves de colores
 *  - Cristales de Conocimiento coleccionables
 *  - Monstruos patrullando y Jefe Final con Portal Matemático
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
  fontSize = 56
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
  for (let i = 0; i < 10; i++) {
    const cloud = new THREE.Group();
    [
      { x: 0, y: 0, z: 0, w: 6, h: 1.5, d: 3.5 },
      { x: -2.2, y: 0.5, z: 0.3, w: 3.2, h: 1.3, d: 2.5 },
      { x: 2.1, y: 0.4, z: -0.2, w: 3.5, h: 1.2, d: 2.6 }
    ].forEach((p) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(p.w, p.h, p.d), cloudMat);
      m.position.set(p.x, p.y, p.z);
      cloud.add(m);
    });
    cloud.position.set((i % 2 === 0 ? -1 : 1) * (20 + (i % 3) * 5), 22 + (i % 3) * 3, -i * 22);
    scene.add(cloud);
  }
}

function createCheckpoint(scene, checkpoints, { x, y, z, sectionNum }) {
  const mat = new THREE.MeshStandardMaterial({
    map: createStudTexture('#94a3b8', 1, 1),
    roughness: 0.4
  });
  const pad = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.25, 2.6), mat);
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
      mat.emissiveIntensity = 0.4;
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
    new THREE.BoxGeometry(0.95, 1.25, 0.95),
    new THREE.MeshStandardMaterial({ map: createStudTexture('#334155', 1, 1), roughness: 0.5 })
  );
  base.position.y = 0.625;
  base.castShadow = true;
  group.add(base);

  const screenMat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.65 });
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.18, 0.65), screenMat);
  screen.position.y = 1.32;
  screen.rotation.x = 0.22;
  group.add(screen);

  const sign = createSignMesh(puzzle.question, { width: 3.0, height: 0.95, borderColor: color, fontSize: 50 });
  sign.position.set(0, 2.35, 0);
  group.add(sign);

  scene.add(group);

  const item = {
    kind: 'math_pedestal',
    id, label, puzzle, rewardType, rewardTool,
    position: new THREE.Vector3(x, y + 1.2, z),
    solved: false,
    onSolve,
    markSolved() {
      this.solved = true;
      screenMat.color.setHex(0x22c55e);
      screenMat.emissive.setHex(0x16a34a);
    }
  };
  interactables.push(item);
  return item;
}

function createMinigameStation(scene, interactables, { x, y, z, minigameType, label, color = '#a855f7', onComplete }) {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  const pillar = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 1.4, 1.1),
    new THREE.MeshStandardMaterial({ map: createStudTexture(color, 1, 1), emissive: color, emissiveIntensity: 0.25 })
  );
  pillar.position.y = 0.7;
  pillar.castShadow = true;
  group.add(pillar);

  const orb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.42, 0),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xeab308, emissiveIntensity: 0.6 })
  );
  orb.position.y = 1.85;
  group.add(orb);

  const sign = createSignMesh(label, { width: 3.5, height: 0.95, borderColor: color, fontSize: 40 });
  sign.position.set(0, 2.8, 0);
  group.add(sign);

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
  const roomX = dir * 13.5;

  // Piso de la habitación secreta
  createBlock(scene, colliders, { x: roomX, y: floorY - 1, z: zCenter, w: 12, h: 2, d: 10, color: '#4c1d95' });
  // Muros de la habitación secreta
  createBlock(scene, colliders, { x: roomX + dir * 6, y: floorY + 5, z: zCenter, w: 1.2, h: 12, d: 10, color: theme.wallColor });
  createBlock(scene, colliders, { x: roomX, y: floorY + 5, z: zCenter - 5, w: 12, h: 12, d: 1.2, color: theme.wallColor });
  createBlock(scene, colliders, { x: roomX, y: floorY + 5, z: zCenter + 5, w: 12, h: 12, d: 1.2, color: theme.wallColor });

  // Puerta de llave de color en x = dir * 7.6
  const doorColor = requiredKey === 'gold' ? '#facc15' : '#38bdf8';
  const keyLabel = requiredKey === 'gold' ? 'Llave Dorada 🗝️' : 'Llave Azul 🗝️';
  const secretDoor = createBlock(scene, colliders, {
    x: dir * 7.6, y: floorY + 2.2, z: zCenter, w: 0.8, h: 4.4, d: 4.0,
    color: doorColor, emissive: doorColor, emissiveIntensity: 0.35
  });

  const sign = createSignMesh(`Sala Secreta (${keyLabel})`, {
    width: 3.4, height: 0.9, borderColor: doorColor, fontSize: 36
  });
  sign.position.set(dir * 6.8, floorY + 5.0, zCenter);
  sign.rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
  scene.add(sign);

  interactables.push({
    kind: 'key_door',
    requiredKey,
    label: `Abrir Sala Secreta (${keyLabel})`,
    position: new THREE.Vector3(dir * 6.2, floorY + 1.2, zCenter),
    solved: false,
    doorCollider: secretDoor,
    targetY: floorY + 7.2,
    markSolved() { this.solved = true; }
  });

  // Cristal de Conocimiento + Monedas dentro de la sala secreta
  const crystalType = requiredKey === 'gold' ? 'sub' : 'add';
  const cMesh = createCrystalMesh(requiredKey === 'gold' ? 0xfacc15 : 0x38bdf8);
  cMesh.position.set(roomX, floorY + 1.2, zCenter);
  scene.add(cMesh);
  collectibles.push({
    kind: 'crystal',
    crystalType,
    coins: 25,
    mesh: cMesh,
    position: cMesh.position,
    collected: false
  });
}

function createSealedDoorWall(scene, colliders, theme, { z, floorY, doorPuzzle, doorTitle, animatedDoors, interactables }) {
  createBlock(scene, colliders, { x: -4.6, y: floorY + 6.5, z, w: 4.8, h: 13, d: 1.4, color: theme.wallColor });
  createBlock(scene, colliders, { x: 4.6, y: floorY + 6.5, z, w: 4.8, h: 13, d: 1.4, color: theme.wallColor });
  createBlock(scene, colliders, { x: 0, y: floorY + 8.7, z, w: 4.4, h: 8.6, d: 1.4, color: theme.wallColor });

  const door = createBlock(scene, colliders, {
    x: 0, y: floorY + 2.2, z, w: 4.4, h: 4.4, d: 0.7,
    color: theme.doorColor, emissive: theme.doorColor, emissiveIntensity: 0.35
  });

  const sign = createSignMesh(doorPuzzle.question, {
    width: 4.4, height: 1.35, borderColor: theme.accentColor, fontSize: 58
  });
  sign.position.set(0, floorY + 5.4, z + 0.85);
  scene.add(sign);

  createMathPedestal(scene, interactables, {
    x: 2.9, y: floorY, z: z + 2.0,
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

  const SECTION_LEN = 18;
  const CORRIDOR_W = 14;
  const WALL_H = 14;

  const toolRewards = [
    { tool: 'sword',   type: 'tool', label: 'Obtener Espada Láser' },
    { tool: null,      type: 'heal', label: 'Poción de Vida (+1 ❤️)' },
    { tool: 'pistol',  type: 'tool', label: 'Obtener Pistola de Suma' },
    { tool: 'pickaxe', type: 'tool', label: 'Obtener Pico de Cristal' },
    { tool: null,      type: 'heal', label: 'Poción de Vida (+1 ❤️)' },
    { tool: 'spear',   type: 'tool', label: 'Obtener Lanzador Múltiple' },
    { tool: null,      type: 'heal', label: 'Escudo Extra (+1 🛡️)' },
    { tool: 'freezer', type: 'tool', label: 'Obtener Congelador' },
    { tool: null,      type: 'heal', label: 'Poción de Vida (+1 ❤️)' },
    { tool: null,      type: 'heal', label: 'Carga Energía (+1 ❤️)' },
    { tool: 'pistol',  type: 'tool', label: 'Mejora Pistola (+15 🪙)' },
    { tool: 'pickaxe', type: 'tool', label: 'Pico Reforzado (+15 🪙)' },
    { tool: null,      type: 'heal', label: 'Poción de Vida (+1 ❤️)' },
    { tool: 'spear',   type: 'tool', label: 'Lanza Dorada (+15 🪙)' },
    { tool: null,      type: 'heal', label: 'Poción de Vida (+1 ❤️)' },
    { tool: null,      type: 'heal', label: 'Tesoro Monedas (+20 🪙)' }
  ];

  let toolIdx = 0;
  let doorIdx = 0;

  for (let sec = 1; sec <= 10; sec++) {
    const zStart = 8 - (sec - 1) * SECTION_LEN;
    const zEnd = zStart - SECTION_LEN;
    const zMid = (zStart + zEnd) / 2;
    const floorY = (sec - 1) * 0.4;

    if (sec === 2 || sec === 8) {
      createBlock(scene, colliders, { x: 0, y: floorY - 1, z: zStart - 3, w: CORRIDOR_W, h: 2, d: 6, color: theme.floorColor });
      createBlock(scene, colliders, { x: -2.0, y: floorY - 0.3, z: zMid + 1.8, w: 3.8, h: 1, d: 3.8, color: theme.accentColor });
      createBlock(scene, colliders, { x: 2.0, y: floorY - 0.1, z: zMid - 2.6, w: 3.8, h: 1, d: 3.8, color: theme.accentColor });
      createBlock(scene, colliders, { x: 0, y: floorY - 1, z: zEnd + 3.5, w: CORRIDOR_W, h: 2, d: 7, color: theme.floorColor });

      const hazard = new THREE.Mesh(
        new THREE.PlaneGeometry(CORRIDOR_W, 10),
        new THREE.MeshStandardMaterial({
          map: createStudTexture(theme.hazardColor, 4, 3),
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
    }

    // Muros laterales (con abertura para Salas Secretas en Secciones 3 y 7)
    if (sec === 3) {
      createBlock(scene, colliders, { x: -CORRIDOR_W / 2 - 0.6, y: floorY + WALL_H / 2 - 1, z: zMid, w: 1.2, h: WALL_H, d: SECTION_LEN, color: theme.wallColor });
      createBlock(scene, colliders, { x: CORRIDOR_W / 2 + 0.6, y: floorY + WALL_H / 2 - 1, z: zMid + 5.5, w: 1.2, h: WALL_H, d: 7, color: theme.wallColor });
      createBlock(scene, colliders, { x: CORRIDOR_W / 2 + 0.6, y: floorY + WALL_H / 2 - 1, z: zMid - 5.5, w: 1.2, h: WALL_H, d: 7, color: theme.wallColor });
      createSecretRoom(scene, colliders, interactables, collectibles, theme, { side: 'right', zCenter: zMid, floorY, requiredKey: 'blue' });
    } else if (sec === 7) {
      createBlock(scene, colliders, { x: CORRIDOR_W / 2 + 0.6, y: floorY + WALL_H / 2 - 1, z: zMid, w: 1.2, h: WALL_H, d: SECTION_LEN, color: theme.wallColor });
      createBlock(scene, colliders, { x: -CORRIDOR_W / 2 - 0.6, y: floorY + WALL_H / 2 - 1, z: zMid + 5.5, w: 1.2, h: WALL_H, d: 7, color: theme.wallColor });
      createBlock(scene, colliders, { x: -CORRIDOR_W / 2 - 0.6, y: floorY + WALL_H / 2 - 1, z: zMid - 5.5, w: 1.2, h: WALL_H, d: 7, color: theme.wallColor });
      createSecretRoom(scene, colliders, interactables, collectibles, theme, { side: 'left', zCenter: zMid, floorY, requiredKey: 'gold' });
    } else {
      createBlock(scene, colliders, { x: -CORRIDOR_W / 2 - 0.6, y: floorY + WALL_H / 2 - 1, z: zMid, w: 1.2, h: WALL_H, d: SECTION_LEN, color: theme.wallColor });
      createBlock(scene, colliders, { x: CORRIDOR_W / 2 + 0.6, y: floorY + WALL_H / 2 - 1, z: zMid, w: 1.2, h: WALL_H, d: SECTION_LEN, color: theme.wallColor });
    }

    if (sec >= 2) {
      createCheckpoint(scene, checkpoints, { x: 0, y: floorY, z: zStart - 1.8, sectionNum: sec });
    }

    const secSign = createSignMesh(`SECCIÓN ${sec}/10`, { width: 3.4, height: 0.9, borderColor: theme.accentColor, fontSize: 48 });
    secSign.position.set(-4.5, floorY + 3.2, zStart - 2.2);
    secSign.rotation.y = 0.4;
    scene.add(secSign);

    // Pedestales de herramientas/vida
    const pedestalsInSec = sec === 2 || sec === 9 ? 1 : sec === 10 ? 0 : 2;
    for (let p = 0; p < pedestalsInSec && toolIdx < 16; p++) {
      const rw = toolRewards[toolIdx];
      const pz = puzzles.tools[toolIdx];
      toolIdx++;

      const px = p === 0 ? -4.2 : 4.2;
      const pPosZ = (sec === 2 || sec === 8) ? zEnd + 5.0 : zMid + (p === 0 ? 2.8 : -2.2);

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

    // Estaciones de Minijuegos y Métodos Lógicos
    if (sec === 1) {
      createMinigameStation(scene, interactables, {
        x: 0, y: floorY, z: zMid - 1.0,
        minigameType: 'training',
        label: '🎯 Sala Entrenamiento',
        color: '#f59e0b'
      });
    } else if (sec === 3) {
      createMinigameStation(scene, interactables, {
        x: 0, y: floorY, z: zMid + 2.5,
        minigameType: 'sequence',
        label: '🌉 Puente Numérico',
        color: '#0ea5e9'
      });
    } else if (sec === 5) {
      createMinigameStation(scene, interactables, {
        x: 0, y: floorY, z: zMid + 1.5,
        minigameType: 'deduction',
        label: '🕵️ Cofres Lógicos',
        color: '#a855f7'
      });
    } else if (sec === 6) {
      createMinigameStation(scene, interactables, {
        x: 0, y: floorY, z: zMid + 2.0,
        minigameType: 'balance',
        label: '⚖️ Balanza Matemática',
        color: '#eab308'
      });
    } else if (sec === 7) {
      createMinigameStation(scene, interactables, {
        x: 0, y: floorY, z: zMid + 2.5,
        minigameType: 'memory',
        label: '🧠 Memoria Matemática',
        color: '#10b981'
      });
    } else if (sec === 9) {
      createMinigameStation(scene, interactables, {
        x: 0, y: floorY, z: zMid + 2.0,
        minigameType: 'potions',
        label: '⚗️ Lab. de Pociones',
        color: '#f43f5e'
      });
    }

    // Puertas cerradas principales (2, 4, 6, 8)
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

    // Barrera de Cristal en Sección 4 y 7 que requiere Pico de Cristal
    if (sec === 4) {
      const barCol = createBlock(scene, colliders, {
        x: 0, y: floorY + 2.2, z: zMid + 3.0, w: 4.4, h: 4.4, d: 0.8,
        color: '#22d3ee', emissive: '#0891b2', emissiveIntensity: 0.45, transparent: true, opacity: 0.8
      });
      createBlock(scene, colliders, { x: -4.6, y: floorY + 6.5, z: zMid + 3.0, w: 4.8, h: 13, d: 1.2, color: theme.wallColor });
      createBlock(scene, colliders, { x: 4.6, y: floorY + 6.5, z: zMid + 3.0, w: 4.8, h: 13, d: 1.2, color: theme.wallColor });
      createBlock(scene, colliders, { x: 0, y: floorY + 8.7, z: zMid + 3.0, w: 4.4, h: 8.6, d: 1.2, color: theme.wallColor });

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

    // Sección 10: Arena del Jefe Final + Portal Matemático
    if (sec === 10) {
      const bossDoor = createBlock(scene, colliders, {
        x: 0, y: floorY + 2.2, z: zEnd + 0.8, w: 4.4, h: 4.4, d: 0.7,
        color: '#ef4444', emissive: '#b91c1c', emissiveIntensity: 0.4
      });
      createBlock(scene, colliders, { x: -4.6, y: floorY + 6.5, z: zEnd + 0.8, w: 4.8, h: 13, d: 1.4, color: theme.wallColor });
      createBlock(scene, colliders, { x: 4.6, y: floorY + 6.5, z: zEnd + 0.8, w: 4.8, h: 13, d: 1.4, color: theme.wallColor });
      createBlock(scene, colliders, { x: 0, y: floorY + 8.7, z: zEnd + 0.8, w: 4.4, h: 8.6, d: 1.4, color: theme.wallColor });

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

    // Monstruos patrullando
    if ([3, 4, 5, 6, 7, 9].includes(sec)) {
      const mMesh = createMonsterMesh(theme.monsterColor);
      const mz = zMid - 2.0;
      mMesh.position.set(0, floorY, mz);
      scene.add(mMesh);

      monsters.push({
        mesh: mMesh,
        baseX: 0,
        z: mz,
        y: floorY,
        range: 4.2,
        speed: 2.1 + sec * 0.2,
        dir: sec % 2 === 0 ? 1 : -1,
        hp: 2,
        alive: true,
        frozenTimer: 0,
        flashTimer: 0
      });
    }
  }

  // Plataforma Final + Portal Matemático de Victoria
  const finalFloorY = 9 * 0.4;
  const finalZ = 8 - 10 * SECTION_LEN - 4;
  createBlock(scene, colliders, { x: 0, y: finalFloorY - 1, z: finalZ, w: CORRIDOR_W, h: 2, d: 10, color: theme.accentColor });
  createBlock(scene, colliders, { x: 0, y: finalFloorY + 6, z: finalZ - 5, w: CORRIDOR_W + 2, h: 14, d: 1.5, color: theme.wallColor });

  const portal = createPortalMesh(0xa855f7);
  portal.position.set(0, finalFloorY + 2.0, finalZ - 1.5);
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
      minX: -2.6, maxX: 2.6,
      minY: finalFloorY - 0.5, maxY: finalFloorY + 4.5,
      minZ: finalZ - 3.6, maxZ: finalZ + 0.6
    },
    initialSpawn: new THREE.Vector3(0, 1.8, 5.5)
  };
}
