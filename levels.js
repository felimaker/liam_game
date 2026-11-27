import * as THREE from 'three';
import { createMonsterMesh, TOOL_DEFS } from './character.js';

/**
 * levels.js
 * Generador procedural de mundos de 10 secciones cerradas (anti-salto),
 * 5 puertas matemáticas principales, 16 pedestales de herramientas/vida (21 problemas totales),
 * cofres/barreras que exigen una herramienta específica y monstruos patrullando.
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
  fontSize = 60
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

  const mat = new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
  return mesh;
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
    minX: x - w / 2,
    maxX: x + w / 2,
    minY: y - h / 2,
    maxY: y + h / 2,
    minZ: z - d / 2,
    maxZ: z + d / 2,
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
    const parts = [
      { x: 0, y: 0, z: 0, w: 6, h: 1.5, d: 3.5 },
      { x: -2.2, y: 0.5, z: 0.3, w: 3.2, h: 1.3, d: 2.5 },
      { x: 2.1, y: 0.4, z: -0.2, w: 3.5, h: 1.2, d: 2.6 }
    ];
    parts.forEach((p) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(p.w, p.h, p.d), cloudMat);
      m.position.set(p.x, p.y, p.z);
      cloud.add(m);
    });
    cloud.position.set((i % 2 === 0 ? -1 : 1) * (18 + (i % 3) * 5), 22 + (i % 3) * 3, -i * 22);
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

/**
 * Crea un pedestal matemático: puede abrir una puerta o entregar una herramienta/vida.
 */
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

  const screenMat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.65
  });
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.18, 0.65), screenMat);
  screen.position.y = 1.32;
  screen.rotation.x = 0.22;
  group.add(screen);

  // Cartel flotante encima del pedestal
  const sign = createSignMesh(puzzle.question, {
    width: 3.0, height: 0.95, borderColor: color, fontSize: 52
  });
  sign.position.set(0, 2.35, 0);
  group.add(sign);

  scene.add(group);

  const item = {
    kind: 'math_pedestal',
    id,
    label,
    puzzle,
    rewardType,
    rewardTool,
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

/**
 * Crea un Cofre o Barrera Especial que SOLO puede abrirse equipando una herramienta específica.
 */
function createToolLockedObject(scene, colliders, interactables, { x, y, z, requiredTool, isBarrier = false, onOpen }) {
  const toolInfo = TOOL_DEFS[requiredTool];
  const group = new THREE.Group();
  group.position.set(x, y, z);

  let collider = null;

  if (isBarrier) {
    // Barrera de cristal que bloquea el paso hasta romperse con el Pico
    collider = createBlock(scene, colliders, {
      x, y: y + 2.2, z, w: 4.2, h: 4.4, d: 0.9,
      color: '#22d3ee', emissive: '#0891b2', emissiveIntensity: 0.5,
      transparent: true, opacity: 0.82
    });
  } else {
    // Cofre cerrado estilo Minecraft/Roblox
    const chestBody = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 1.1, 1.1),
      new THREE.MeshStandardMaterial({ map: createStudTexture('#b45309', 1, 1), roughness: 0.5 })
    );
    chestBody.position.y = 0.55;
    chestBody.castShadow = true;
    const lockPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.38, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.5 })
    );
    lockPlate.position.set(0, 0.65, 0.56);
    group.add(chestBody, lockPlate);
    scene.add(group);
  }

  const sign = createSignMesh(`Requiere: ${toolInfo.icon} ${toolInfo.name}`, {
    width: 3.8, height: 0.95, borderColor: '#f59e0b', fontSize: 40
  });
  sign.position.set(x, y + (isBarrier ? 5.1 : 2.1), z + (isBarrier ? 0.6 : 0));
  scene.add(sign);

  const item = {
    kind: 'tool_locked',
    requiredTool,
    label: isBarrier ? `Romper Barrera (${toolInfo.name})` : `Abrir Cofre (${toolInfo.name})`,
    position: new THREE.Vector3(x, y + 1.2, z),
    solved: false,
    onOpen,
    markSolved() {
      this.solved = true;
      if (collider) {
        collider.active = false;
        scene.remove(collider.mesh);
      } else {
        group.scale.y = 0.6;
      }
      scene.remove(sign);
    }
  };
  interactables.push(item);
  return item;
}

/**
 * Construye una pared cerrada con puerta central imposible de saltar por arriba o los lados.
 */
function createSealedDoorWall(scene, colliders, theme, { z, floorY, doorPuzzle, doorTitle, animatedDoors, interactables }) {
  // Pilares laterales altos (hasta Y = floorY + 13) y dintel superior gigante
  createBlock(scene, colliders, { x: -4.6, y: floorY + 6.5, z, w: 4.8, h: 13, d: 1.4, color: theme.wallColor });
  createBlock(scene, colliders, { x: 4.6, y: floorY + 6.5, z, w: 4.8, h: 13, d: 1.4, color: theme.wallColor });
  createBlock(scene, colliders, { x: 0, y: floorY + 8.7, z, w: 4.4, h: 8.6, d: 1.4, color: theme.wallColor });

  // Puerta bloqueante
  const door = createBlock(scene, colliders, {
    x: 0, y: floorY + 2.2, z, w: 4.4, h: 4.4, d: 0.7,
    color: theme.doorColor, emissive: theme.doorColor, emissiveIntensity: 0.35
  });

  // Cartel sobre la puerta
  const sign = createSignMesh(doorPuzzle.question, {
    width: 4.4, height: 1.35, borderColor: theme.accentColor, fontSize: 60
  });
  sign.position.set(0, floorY + 5.4, z + 0.85);
  scene.add(sign);

  // Pedestal de la puerta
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

/**
 * Construye un mundo completo de 10 secciones conectadas para una temática dada.
 */
export function buildThemedWorld(scene, theme, puzzles) {
  const colliders = [];
  const interactables = [];
  const checkpoints = [];
  const animatedDoors = [];
  const monsters = [];

  createClouds(scene);

  // Cada sección mide 18 unidades de largo en -Z (Secciones 1 a 10 -> Z de +8 a -172)
  const SECTION_LEN = 18;
  const CORRIDOR_W = 14;
  const WALL_H = 14;

  // Catálogo de recompensas para los 16 pedestales de herramientas/mejoras
  const toolRewards = [
    { tool: 'sword',   type: 'tool', label: 'Obtener Espada Láser' },      // S1 - 1
    { tool: null,      type: 'heal', label: 'Poción de Corazón (+1 ❤️)' },  // S1 - 2
    { tool: 'pistol',  type: 'tool', label: 'Obtener Pistola Energía' },   // S2 - 3
    { tool: 'pickaxe', type: 'tool', label: 'Obtener Pico Diamante' },     // S3 - 4
    { tool: null,      type: 'heal', label: 'Poción de Corazón (+1 ❤️)' },  // S3 - 5
    { tool: 'spear',   type: 'tool', label: 'Obtener Lanzador Lanzas' },   // S4 - 6
    { tool: null,      type: 'heal', label: 'Escudo de Vida (+1 ❤️)' },     // S4 - 7
    { tool: 'key',     type: 'tool', label: 'Obtener Llave Maestra' },     // S5 - 8
    { tool: null,      type: 'heal', label: 'Poción de Corazón (+1 ❤️)' },  // S5 - 9
    { tool: null,      type: 'heal', label: 'Carga de Energía (+1 ❤️)' },   // S6 - 10
    { tool: 'pistol',  type: 'tool', label: 'Mejora Pistola (+1 ❤️)' },    // S6 - 11
    { tool: 'pickaxe', type: 'tool', label: 'Pico Reforzado (+1 ❤️)' },    // S7 - 12
    { tool: null,      type: 'heal', label: 'Poción de Corazón (+1 ❤️)' },  // S7 - 13
    { tool: 'spear',   type: 'tool', label: 'Lanza Dorada (+1 ❤️)' },      // S8 - 14
    { tool: null,      type: 'heal', label: 'Poción de Corazón (+1 ❤️)' },  // S8 - 15
    { tool: 'key',     type: 'tool', label: 'Llave Real (+1 ❤️)' }         // S9 - 16
  ];

  let toolIdx = 0;
  let doorIdx = 0;

  for (let sec = 1; sec <= 10; sec++) {
    const zStart = 8 - (sec - 1) * SECTION_LEN;
    const zEnd = zStart - SECTION_LEN;
    const zMid = (zStart + zEnd) / 2;
    const floorY = (sec - 1) * 0.4; // Ligera subida progresiva por sección

    // Piso de la sección (con salto Obby sobre peligro en secciones pares 2 y 8)
    if (sec === 2 || sec === 8) {
      // Plataforma entrada y salida + 2 bloques flotantes Obby
      createBlock(scene, colliders, { x: 0, y: floorY - 1, z: zStart - 3, w: CORRIDOR_W, h: 2, d: 6, color: theme.floorColor });
      createBlock(scene, colliders, { x: -2.0, y: floorY - 0.3, z: zMid + 1.8, w: 3.8, h: 1, d: 3.8, color: theme.accentColor });
      createBlock(scene, colliders, { x: 2.0, y: floorY - 0.1, z: zMid - 2.6, w: 3.8, h: 1, d: 3.8, color: theme.accentColor });
      createBlock(scene, colliders, { x: 0, y: floorY - 1, z: zEnd + 3.5, w: CORRIDOR_W, h: 2, d: 7, color: theme.floorColor });

      // Zona visual de peligro/lava debajo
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

    // Muros laterales ALTOS (anti-salto: imposible salir por los lados)
    createBlock(scene, colliders, {
      x: -CORRIDOR_W / 2 - 0.6, y: floorY + WALL_H / 2 - 1, z: zMid, w: 1.2, h: WALL_H, d: SECTION_LEN, color: theme.wallColor
    });
    createBlock(scene, colliders, {
      x: CORRIDOR_W / 2 + 0.6, y: floorY + WALL_H / 2 - 1, z: zMid, w: 1.2, h: WALL_H, d: SECTION_LEN, color: theme.wallColor
    });

    // Checkpoint al inicio de cada sección (desde la 2 en adelante)
    if (sec >= 2) {
      createCheckpoint(scene, checkpoints, { x: 0, y: floorY, z: zStart - 1.8, sectionNum: sec });
    }

    // Cartel indicador de Sección
    const secSign = createSignMesh(`SECCIÓN ${sec}/10`, {
      width: 3.4, height: 0.9, borderColor: theme.accentColor, fontSize: 48
    });
    secSign.position.set(-4.5, floorY + 3.2, zStart - 2.2);
    secSign.rotation.y = 0.4;
    scene.add(secSign);

    // Colocar pedestales de herramientas/vida en las secciones 1 a 9 (16 en total)
    const pedestalsInSec = sec === 2 || sec === 9 ? 1 : sec === 10 ? 0 : 2;
    for (let p = 0; p < pedestalsInSec && toolIdx < 16; p++) {
      const rw = toolRewards[toolIdx];
      const pz = puzzles.tools[toolIdx];
      toolIdx++;

      const px = p === 0 ? -4.2 : 4.2;
      const pPosZ = (sec === 2 || sec === 8) ? zEnd + 5.0 : zMid + (p === 0 ? 2.5 : -1.5);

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

    // Puertas cerradas en secciones pares (2, 4, 6, 8, 10) -> 5 puertas principales
    if (sec % 2 === 0 && doorIdx < 5) {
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

    // Barreras / Cofres que requieren herramienta específica en secciones 3, 5, 7, 9
    if (sec === 3 || sec === 7) {
      // Barrera de cristal que bloquea el pasillo: solo se rompe con el Pico Diamante
      createBlock(scene, colliders, { x: -4.6, y: floorY + 6.5, z: zEnd + 0.8, w: 4.8, h: 13, d: 1.4, color: theme.wallColor });
      createBlock(scene, colliders, { x: 4.6, y: floorY + 6.5, z: zEnd + 0.8, w: 4.8, h: 13, d: 1.4, color: theme.wallColor });
      createBlock(scene, colliders, { x: 0, y: floorY + 8.7, z: zEnd + 0.8, w: 4.4, h: 8.6, d: 1.4, color: theme.wallColor });

      createToolLockedObject(scene, colliders, interactables, {
        x: 0, y: floorY, z: zEnd + 0.8,
        requiredTool: 'pickaxe',
        isBarrier: true,
        onOpen: () => {}
      });
    } else if (sec === 5 || sec === 9) {
      // Compuerta sellada que solo se abre abriendo el Cofre con la Llave Maestra
      createBlock(scene, colliders, { x: -4.6, y: floorY + 6.5, z: zEnd + 0.8, w: 4.8, h: 13, d: 1.4, color: theme.wallColor });
      createBlock(scene, colliders, { x: 4.6, y: floorY + 6.5, z: zEnd + 0.8, w: 4.8, h: 13, d: 1.4, color: theme.wallColor });
      createBlock(scene, colliders, { x: 0, y: floorY + 8.7, z: zEnd + 0.8, w: 4.4, h: 8.6, d: 1.4, color: theme.wallColor });

      const chestGate = createBlock(scene, colliders, {
        x: 0, y: floorY + 2.2, z: zEnd + 0.8, w: 4.4, h: 4.4, d: 0.7,
        color: '#f59e0b', emissive: '#b45309', emissiveIntensity: 0.35
      });

      createToolLockedObject(scene, colliders, interactables, {
        x: 0, y: floorY, z: zEnd + 3.4,
        requiredTool: 'key',
        isBarrier: false,
        onOpen: () => {
          animatedDoors.push({ collider: chestGate, targetY: floorY + 7.2, speed: 6.0 });
        }
      });
    }

    // Monstruos móviles patrullando en secciones 3, 4, 5, 6, 7, 9
    if ([3, 4, 5, 6, 7, 9].includes(sec)) {
      const mMesh = createMonsterMesh(theme.monsterColor);
      const mz = zMid - 1.0;
      mMesh.position.set(0, floorY, mz);
      scene.add(mMesh);

      monsters.push({
        mesh: mMesh,
        baseX: 0,
        z: mz,
        y: floorY,
        range: 4.5,
        speed: 2.2 + sec * 0.22,
        dir: sec % 2 === 0 ? 1 : -1,
        hp: 2,
        alive: true,
        flashTimer: 0
      });
    }
  }

  // Plataforma de Victoria detrás de la Puerta de la Sección 10
  const finalFloorY = 9 * 0.4;
  const finalZ = 8 - 10 * SECTION_LEN - 4;
  createBlock(scene, colliders, {
    x: 0, y: finalFloorY - 1, z: finalZ, w: CORRIDOR_W, h: 2, d: 10, color: theme.accentColor
  });
  // Muro trasero para cerrar el mundo
  createBlock(scene, colliders, {
    x: 0, y: finalFloorY + 6, z: finalZ - 5, w: CORRIDOR_W + 2, h: 14, d: 1.5, color: theme.wallColor
  });

  const victoryPad = new THREE.Mesh(
    new THREE.BoxGeometry(5.5, 0.35, 4.5),
    new THREE.MeshStandardMaterial({
      map: createStudTexture('#10b981', 2, 2),
      emissive: 0xfacc15,
      emissiveIntensity: 0.55
    })
  );
  victoryPad.position.set(0, finalFloorY + 0.18, finalZ - 1.5);
  scene.add(victoryPad);

  return {
    colliders,
    interactables,
    checkpoints,
    animatedDoors,
    monsters,
    victoryZone: {
      minX: -3.0, maxX: 3.0,
      minY: finalFloorY - 0.5, maxY: finalFloorY + 4.5,
      minZ: finalZ - 4.0, maxZ: finalZ + 1.0
    },
    initialSpawn: new THREE.Vector3(0, 1.8, 5.5)
  };
}
