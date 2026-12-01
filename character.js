import * as THREE from 'three';

/**
 * character.js
 * Generador de personaje 3D (Cúbico / Clásico), bracitos en 1ra persona,
 * herramientas/armas con habilidades matemáticas, compañero robot Bit-Bot,
 * cristales de conocimiento, portales y monstruos/jefes.
 */

export const HERO_PRESETS = {
  explorador_azul: {
    name: 'Explorador Azul',
    icon: '🧑',
    bodyStyle: 'cubico',
    skinColor: '#f1c27d',
    shirtColor: '#0ea5e9',
    pantsColor: '#1e3a8a',
    hairColor: '#451a03',
    hat: 'none',
    back: 'cape'
  },
  clasico_bloque: {
    name: 'Clásico Bloques',
    icon: '🧱',
    bodyStyle: 'clasico',
    skinColor: '#facc15',
    shirtColor: '#2563eb',
    pantsColor: '#22c55e',
    hairColor: '#facc15',
    hat: 'crown',
    back: 'none'
  },
  caballero_oro: {
    name: 'Caballero Dorado',
    icon: '🛡️',
    bodyStyle: 'cubico',
    skinColor: '#fde68a',
    shirtColor: '#f59e0b',
    pantsColor: '#78350f',
    hairColor: '#b45309',
    hat: 'crown',
    back: 'cape'
  },
  ninja_verde: {
    name: 'Ninja Esmeralda',
    icon: '🥷',
    bodyStyle: 'clasico',
    skinColor: '#e2e8f0',
    shirtColor: '#10b981',
    pantsColor: '#0f172a',
    hairColor: '#064e3b',
    hat: 'ninja',
    back: 'wings'
  },
  astro_blanco: {
    name: 'Astronauta Estelar',
    icon: '👨‍🚀',
    bodyStyle: 'cubico',
    skinColor: '#38bdf8',
    shirtColor: '#f8fafc',
    pantsColor: '#64748b',
    hairColor: '#94a3b8',
    hat: 'helmet',
    back: 'jetpack'
  }
};

export const TOOL_DEFS = {
  sword:      { id: 'sword',      name: 'Espada Destructora', icon: '🗡️', desc: 'Onda cortante poderosa',    price: 0 },
  metralleta: { id: 'metralleta', name: 'Metralleta Rápida',  icon: '🔫', desc: 'Ráfaga veloz de balas',     price: 20 },
  bazooka:    { id: 'bazooka',    name: 'Bazooca Explosiva',  icon: '🚀', desc: 'Explosión de gran alcance', price: 35 },
  freezer:    { id: 'freezer',    name: 'Congelador',         icon: '❄️', desc: 'Congela enemigos por 5s',   price: 30 },
  pickaxe:    { id: 'pickaxe',    name: 'Pico de Cristal',    icon: '⛏️', desc: 'Destruye barreras',         price: 0 }
};

export function createToolMesh(toolId) {
  const group = new THREE.Group();

  if (toolId === 'sword') {
    const hilt = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.25, 0.1), new THREE.MeshStandardMaterial({ color: 0x78350f }));
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.08, 0.12), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
    guard.position.y = 0.14;
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.72, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.65 })
    );
    blade.position.y = 0.52;
    group.add(hilt, guard, blade);
  } else if (toolId === 'metralleta' || toolId === 'freezer') {
    const isIce = toolId === 'freezer';
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.12), new THREE.MeshStandardMaterial({ color: 0x334155 }));
    const barrel = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.16, 0.58),
      new THREE.MeshStandardMaterial({
        color: isIce ? 0xbae6fd : 0x475569,
        emissive: isIce ? 0x38bdf8 : 0x0f172a,
        emissiveIntensity: 0.4
      })
    );
    barrel.position.set(0, 0.12, -0.18);
    const tip = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.14, 0.1),
      new THREE.MeshStandardMaterial({ color: isIce ? 0xffffff : 0xfacc15, emissive: isIce ? 0x7dd3fc : 0xeab308, emissiveIntensity: 0.7 })
    );
    tip.position.set(0, 0.12, -0.48);
    group.add(grip, barrel, tip);
  } else if (toolId === 'bazooka') {
    const tube = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.14, 0.95, 10),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.5 })
    );
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.16, -0.18);
    const muzzle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.17, 0.17, 0.14, 10),
      new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.5 })
    );
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(0, 0.16, -0.65);
    group.add(tube, muzzle);
  } else if (toolId === 'pickaxe') {
    const stick = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.68, 0.09), new THREE.MeshStandardMaterial({ color: 0x92400e }));
    stick.position.y = 0.24;
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.12, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.45 })
    );
    head.position.y = 0.56;
    group.add(stick, head);
  }

  return group;
}

function buildHatMesh(hatType) {
  const g = new THREE.Group();
  if (hatType === 'crown') {
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.35, metalness: 0.4 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.52), goldMat);
    g.add(base);
    [-0.18, 0, 0.18].forEach((px) => {
      const spike = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.1), goldMat);
      spike.position.set(px, 0.14, -0.18);
      g.add(spike);
    });
  } else if (hatType === 'helmet') {
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(0.58, 0.56, 0.58),
      new THREE.MeshStandardMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.45, roughness: 0.1 })
    );
    glass.position.y = -0.18;
    g.add(glass);
  } else if (hatType === 'ninja') {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.52), new THREE.MeshStandardMaterial({ color: 0xef4444 }));
    band.position.y = -0.1;
    g.add(band);
  } else if (hatType === 'pirate') {
    const brim = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.1, 0.64), new THREE.MeshStandardMaterial({ color: 0x1e293b }));
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.44), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
    top.position.y = 0.14;
    const emblem = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.05), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    emblem.position.set(0, 0.14, -0.23);
    g.add(brim, top, emblem);
  }
  return g;
}

function buildBackAccessory(backType) {
  const g = new THREE.Group();
  if (backType === 'cape') {
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.85, 0.06), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.7 }));
    cape.position.set(0, -0.15, 0.18);
    cape.rotation.x = 0.12;
    g.add(cape);
  } else if (backType === 'jetpack') {
    const metal = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.5 });
    const flame = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    [-0.14, 0.14].forEach((px) => {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.52, 10), metal);
      tank.position.set(px, 0.05, 0.22);
      const fire = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.22, 8), flame);
      fire.rotation.x = Math.PI;
      fire.position.set(px, -0.28, 0.22);
      g.add(tank, fire);
    });
  } else if (backType === 'wings') {
    const wingMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.4, transparent: true, opacity: 0.85
    });
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.5, 0.05), wingMat);
    wingL.position.set(-0.42, 0.1, 0.2);
    wingL.rotation.y = -0.35;
    wingL.rotation.z = 0.2;
    const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.5, 0.05), wingMat);
    wingR.position.set(0.42, 0.1, 0.2);
    wingR.rotation.y = 0.35;
    wingR.rotation.z = -0.2;
    g.add(wingL, wingR);
  }
  return g;
}

export function createBlockyCharacter(config) {
  const isClassic = config.bodyStyle === 'clasico';
  const root = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: config.skinColor, roughness: 0.55 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: config.shirtColor, roughness: 0.45 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: config.pantsColor, roughness: 0.55 });
  const hairMat = new THREE.MeshStandardMaterial({ color: config.hairColor, roughness: 0.7 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });

  const legW = isClassic ? 0.27 : 0.24;
  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.15, 0.7, 0);
  const leftLegMesh = new THREE.Mesh(new THREE.BoxGeometry(legW, 0.7, 0.27), pantsMat);
  leftLegMesh.position.y = -0.35;
  leftLegMesh.castShadow = true;
  leftLeg.add(leftLegMesh);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.15, 0.7, 0);
  const rightLegMesh = new THREE.Mesh(new THREE.BoxGeometry(legW, 0.7, 0.27), pantsMat);
  rightLegMesh.position.y = -0.35;
  rightLegMesh.castShadow = true;
  rightLeg.add(rightLegMesh);

  const torsoW = isClassic ? 0.62 : 0.54;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(torsoW, 0.68, 0.3), shirtMat);
  torso.position.y = 1.04;
  torso.castShadow = true;

  const backAcc = buildBackAccessory(config.back);
  backAcc.position.set(0, 1.15, 0);
  root.add(backAcc);

  const head = new THREE.Group();
  head.position.set(0, 1.62, 0);
  if (isClassic) {
    const cHead = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.46, 16), skinMat);
    cHead.castShadow = true;
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.04), eyeMat);
    eyeL.position.set(-0.09, 0.04, -0.24);
    const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.04), eyeMat);
    eyeR.position.set(0.09, 0.04, -0.24);
    const smile = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.04), eyeMat);
    smile.position.set(0, -0.08, -0.24);
    head.add(cHead, eyeL, eyeR, smile);
  } else {
    const bHead = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.48), skinMat);
    bHead.castShadow = true;
    const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.5), hairMat);
    hairTop.position.y = 0.2;
    const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.04), eyeMat);
    eyeL.position.set(-0.11, 0.02, -0.24);
    const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.04), eyeMat);
    eyeR.position.set(0.11, 0.02, -0.24);
    head.add(bHead, hairTop, eyeL, eyeR);
  }

  if (config.hat && config.hat !== 'none') {
    const hatMesh = buildHatMesh(config.hat);
    hatMesh.position.y = 0.28;
    head.add(hatMesh);
  }

  const armX = isClassic ? 0.44 : 0.39;
  const leftArm = new THREE.Group();
  leftArm.position.set(-armX, 1.34, 0);
  const leftArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.65, 0.22), isClassic ? skinMat : shirtMat);
  leftArmMesh.position.y = -0.3;
  leftArmMesh.castShadow = true;
  leftArm.add(leftArmMesh);

  const rightArm = new THREE.Group();
  rightArm.position.set(armX, 1.34, 0);
  const rightArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.65, 0.22), isClassic ? skinMat : shirtMat);
  rightArmMesh.position.y = -0.3;
  rightArmMesh.castShadow = true;
  rightArm.add(rightArmMesh);

  const toolMount = new THREE.Group();
  toolMount.position.set(0, -0.58, -0.1);
  toolMount.rotation.x = -Math.PI / 3;
  rightArm.add(toolMount);

  root.add(leftLeg, rightLeg, torso, head, leftArm, rightArm);

  let walkPhase = 0;

  return {
    mesh: root,
    setTool(toolId) {
      while (toolMount.children.length > 0) toolMount.remove(toolMount.children[0]);
      if (toolId) toolMount.add(createToolMesh(toolId));
    },
    animate(dt, isMoving, attackTimer) {
      if (isMoving) {
        walkPhase += dt * 10;
        const swing = Math.sin(walkPhase) * 0.65;
        leftLeg.rotation.x = swing;
        rightLeg.rotation.x = -swing;
        leftArm.rotation.x = -swing * 0.8;
        if (attackTimer <= 0) rightArm.rotation.x = swing * 0.8;
      } else {
        leftLeg.rotation.x *= 0.82;
        rightLeg.rotation.x *= 0.82;
        leftArm.rotation.x *= 0.82;
        if (attackTimer <= 0) rightArm.rotation.x *= 0.82;
      }

      if (attackTimer > 0) {
        rightArm.rotation.x = -1.3 * Math.sin(attackTimer * Math.PI * 4);
      }
    }
  };
}

export function createFirstPersonArms(config) {
  const root = new THREE.Group();
  const sleeveMat = new THREE.MeshStandardMaterial({ color: config.shirtColor, roughness: 0.5 });
  const skinMat = new THREE.MeshStandardMaterial({ color: config.skinColor, roughness: 0.6 });

  function makeArm(isRight) {
    const arm = new THREE.Group();
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.16), sleeveMat);
    sleeve.position.y = -0.14;
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.22, 0.15), skinMat);
    hand.position.y = -0.36;
    arm.add(sleeve, hand);
    arm.rotation.set(0.92, isRight ? -0.1 : 0.1, isRight ? -0.2 : 0.2);
    return arm;
  }

  const leftGroup = new THREE.Group();
  leftGroup.position.set(-0.46, -0.34, -0.58);
  leftGroup.add(makeArm(false));

  const rightGroup = new THREE.Group();
  rightGroup.position.set(0.46, -0.34, -0.58);
  rightGroup.add(makeArm(true));

  const toolMount = new THREE.Group();
  toolMount.position.set(-0.04, 0.08, -0.18);
  toolMount.rotation.set(-0.32, -0.12, 0.15);
  rightGroup.add(toolMount);

  root.add(leftGroup, rightGroup);

  let bobPhase = 0;
  const leftBase = leftGroup.position.clone();
  const rightBase = rightGroup.position.clone();

  return {
    mesh: root,
    setTool(toolId) {
      while (toolMount.children.length > 0) toolMount.remove(toolMount.children[0]);
      if (toolId) {
        const tm = createToolMesh(toolId);
        tm.scale.setScalar(0.52);
        toolMount.add(tm);
      }
    },
    animate(dt, isMoving, attackTimer) {
      if (isMoving) {
        bobPhase += dt * 9;
        leftGroup.position.y = leftBase.y + Math.sin(bobPhase + Math.PI) * 0.025;
        rightGroup.position.y = rightBase.y + Math.sin(bobPhase) * 0.025;
      } else {
        leftGroup.position.lerp(leftBase, 0.15);
        rightGroup.position.lerp(rightBase, 0.15);
      }

      if (attackTimer > 0) {
        rightGroup.rotation.x = -0.95 * Math.sin(attackTimer * Math.PI * 4);
      } else {
        rightGroup.rotation.x *= 0.8;
      }
    }
  };
}

/**
 * Compañero Robot flotante 3D ("Bit-Bot") que acompaña al jugador.
 */
export function createRobotCompanion() {
  const group = new THREE.Group();

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.55, 0.45),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.4, roughness: 0.3 })
  );
  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.18, 0.06),
    new THREE.MeshBasicMaterial({ color: 0x0f172a })
  );
  visor.position.set(0, 0.05, -0.22);

  const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.02), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
  eyeL.position.set(-0.1, 0.05, -0.25);
  const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.02), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
  eyeR.position.set(0.1, 0.05, -0.25);

  const antenna = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.25, 0.06), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
  antenna.position.y = 0.4;

  group.add(body, visor, eyeL, eyeR, antenna);
  return group;
}

/**
 * Hongo 3D único estilo clásico para ganar +1 Vida Extra.
 */
export function createMushroomMesh() {
  const group = new THREE.Group();
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.28, 0.42, 10),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7 })
  );
  stem.position.y = 0.21;
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.45, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 0.35 })
  );
  cap.position.y = 0.38;
  const spot = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  spot.position.set(0, 0.72, 0.25);
  group.add(stem, cap, spot);
  return group;
}

/**
 * Mago Sabio 3D que hace preguntas matemáticas para dar corazones o monedas.
 */
export function createWizardMesh() {
  const group = new THREE.Group();
  const robe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.48, 1.15, 10),
    new THREE.MeshStandardMaterial({ color: 0x7e22ce, roughness: 0.5 })
  );
  robe.position.y = 0.58;
  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.42, 0.42),
    new THREE.MeshStandardMaterial({ color: 0xfde68a })
  );
  head.position.y = 1.35;
  const hatBrim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.48, 0.48, 0.08, 12),
    new THREE.MeshStandardMaterial({ color: 0x4c1d95 })
  );
  hatBrim.position.y = 1.56;
  const hatCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.3, 0.6, 10),
    new THREE.MeshStandardMaterial({ color: 0x5b21b6, emissive: 0x6d28d9, emissiveIntensity: 0.3 })
  );
  hatCone.position.y = 1.88;
  const staff = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 1.5, 8),
    new THREE.MeshStandardMaterial({ color: 0x92400e })
  );
  staff.position.set(0.5, 0.75, 0.15);
  const orb = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.15, 0),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  orb.position.set(0.5, 1.55, 0.15);
  group.add(robe, head, hatBrim, hatCone, staff, orb);
  return group;
}

export function createCrystalMesh(hexColor = 0x22d3ee) {
  const mesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.52, 0),
    new THREE.MeshStandardMaterial({
      color: hexColor,
      emissive: hexColor,
      emissiveIntensity: 0.6,
      roughness: 0.15
    })
  );
  mesh.castShadow = true;
  return mesh;
}

export function createPortalMesh(hexColor = 0xa855f7) {
  const group = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.6, 0.22, 12, 28),
    new THREE.MeshStandardMaterial({ color: hexColor, emissive: hexColor, emissiveIntensity: 0.7 })
  );
  const core = new THREE.Mesh(
    new THREE.CircleGeometry(1.4, 24),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
  );
  group.add(ring, core);
  return group;
}

  /**
   * Crea 4 tipos de animales/muñequitos enemigos con 4 niveles de agresividad:
   *  - Nivel 1 (Baja): Rana/Slime Saltarina
   *  - Nivel 2 (Media): Lobo/Zorro Cazador
   *  - Nivel 3 (Alta): Águila/Avispa Emboscadora
   *  - Nivel 4 (Extrema): Guardián Tirador (dispara energía)
   */
  export function createMonsterMesh(colorHex = '#dc2626', aggressionLevel = 1) {
    const group = new THREE.Group();
    const levelColors = {
      1: '#22c55e', // Verde vibrante (Rana)
      2: '#f97316', // Naranja cazador (Lobo)
      3: '#eab308', // Amarillo alerta (Avispa/Águila)
      4: '#ef4444', // Rojo intenso (Guardián Tirador)
      5: '#4d7c0f', // Verde oscuro (Zombie)
      6: '#38bdf8'  // Azul cielo (Pájaro Bravo)
    };
    const mainColor = levelColors[aggressionLevel] || colorHex;

    const bodyMat = new THREE.MeshStandardMaterial({
    color: mainColor,
      roughness: 0.42,
      emissive: mainColor,
      emissiveIntensity: 0.2
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a });
    const eyeMat = new THREE.MeshBasicMaterial({ color: aggressionLevel >= 3 ? 0xffffff : 0xfef08a });

    if (aggressionLevel === 1) {
      // Nivel 1: Rana/Slime Saltarina
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 1.1), bodyMat);
      body.position.y = 0.45;
      body.castShadow = true;
      const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.14), eyeMat);
      eyeL.position.set(-0.28, 0.92, 0.35);
      const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.14), eyeMat);
      eyeR.position.set(0.28, 0.92, 0.35);
      group.add(body, eyeL, eyeR);
    } else if (aggressionLevel === 2) {
      // Nivel 2: Lobo/Zorro Cazador (cuerpo alargado + orejas)
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.75, 1.35), bodyMat);
      body.position.y = 0.55;
      body.castShadow = true;
      const snout = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.35, 0.45), darkMat);
      snout.position.set(0, 0.55, 0.75);
      const earL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.35, 0.18), darkMat);
      earL.position.set(-0.28, 1.05, 0.35);
      const earR = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.35, 0.18), darkMat);
      earR.position.set(0.28, 1.05, 0.35);
      const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.08), eyeMat);
      eyeL.position.set(-0.22, 0.72, 0.68);
      const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.08), eyeMat);
      eyeR.position.set(0.22, 0.72, 0.68);
      group.add(body, snout, earL, earR, eyeL, eyeR);
    } else if (aggressionLevel === 3) {
      // Nivel 3: Avispa/Águila Emboscadora (alas + aguijón)
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 1.1), bodyMat);
      body.position.y = 1.1;
      body.castShadow = true;
      const wingMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.75 });
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.1, 0.45), wingMat);
      wingL.position.set(-0.78, 1.35, 0);
      wingL.rotation.z = 0.25;
      const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.1, 0.45), wingMat);
      wingR.position.set(0.78, 1.35, 0);
      wingR.rotation.z = -0.25;
      const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.08), eyeMat);
      eyeL.position.set(-0.22, 1.2, 0.56);
      const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.08), eyeMat);
      eyeR.position.set(0.22, 1.2, 0.56);
      group.add(body, wingL, wingR, eyeL, eyeR);
    } else if (aggressionLevel === 5) {
      // Zombie con brazos extendidos
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.0, 0.45), new THREE.MeshStandardMaterial({ color: 0x1d4ed8 }));
      torso.position.y = 0.75;
      torso.castShadow = true;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.55), bodyMat);
      head.position.y = 1.52;
      const armL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.7), bodyMat);
      armL.position.set(-0.48, 1.05, 0.35);
      const armR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.7), bodyMat);
      armR.position.set(0.48, 1.05, 0.35);
      const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.06), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      eyeL.position.set(-0.14, 1.56, 0.28);
      const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.06), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      eyeR.position.set(0.14, 1.56, 0.28);
      group.add(torso, head, armL, armR, eyeL, eyeR);
    } else if (aggressionLevel === 6) {
      // Pájaro Bravo (tranquilo hasta que lo molestan)
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 0.85), bodyMat);
      body.position.y = 1.6;
      body.castShadow = true;
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.35, 6), new THREE.MeshStandardMaterial({ color: 0xfacc15 }));
      beak.rotation.x = Math.PI / 2;
      beak.position.set(0, 1.6, 0.55);
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.1, 0.4), bodyMat);
      wingL.position.set(-0.68, 1.65, 0);
      const wingR = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.1, 0.4), bodyMat);
      wingR.position.set(0.68, 1.65, 0);
      const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.06), eyeMat);
      eyeL.position.set(-0.18, 1.72, 0.42);
      const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.06), eyeMat);
      eyeR.position.set(0.18, 1.72, 0.42);
      group.add(body, beak, wingL, wingR, eyeL, eyeR);
    } else {
      // Nivel 4: Guardián Tirador (muñequito armado con cañón frontal)
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.4, 1.0), bodyMat);
      body.position.y = 0.75;
      body.castShadow = true;
      const cannon = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.65), darkMat);
      cannon.position.set(0, 0.8, 0.65);
      const hornL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.38, 0.18), darkMat);
      hornL.position.set(-0.38, 1.6, 0);
      const hornR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.38, 0.18), darkMat);
      hornR.position.set(0.38, 1.6, 0);
      const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.08), eyeMat);
      eyeL.position.set(-0.25, 1.15, 0.52);
      const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.08), eyeMat);
      eyeR.position.set(0.25, 1.15, 0.52);
      group.add(body, cannon, hornL, hornR, eyeL, eyeR);
    }

    return group;
  }
