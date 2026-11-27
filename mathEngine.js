/**
 * mathEngine.js
 * Generador dinámico de operaciones matemáticas para 1°, 2° y 3° de Primaria:
 * Sumas, Restas (siempre >= 0), Multiplicaciones e Incógnitas [ ? ].
 * Genera 21+ problemas por mundo (5 para puertas de sección + 16 para herramientas/cofres/vida).
 */

const GRADE_CONFIGS = {
  grado1_facil:      { min: 1,  max: 15,  multTables: [2, 5] },
  grado1_medio:      { min: 2,  max: 25,  multTables: [2, 3, 5] },
  grado1_reto:       { min: 5,  max: 30,  multTables: [2, 3, 5, 10] },
  grado2_facil:      { min: 10, max: 50,  multTables: [2, 3, 4, 5] },
  grado2_mult_intro: { min: 10, max: 50,  multTables: [2, 5, 10] },
  grado2_medio:      { min: 10, max: 65,  multTables: [2, 3, 4, 5, 10] },
  grado2_reto:       { min: 15, max: 80,  multTables: [2, 3, 4, 5, 6, 10] },
  grado3_facil:      { min: 20, max: 120, multTables: [2, 3, 4, 5, 6, 7] },
  grado3_medio:      { min: 25, max: 150, multTables: [2, 3, 4, 5, 6, 7, 8, 9] },
  grado3_reto:       { min: 30, max: 180, multTables: [2, 3, 4, 5, 6, 7, 8, 9, 10] },
  grado3_maestro:    { min: 40, max: 200, multTables: [3, 4, 5, 6, 7, 8, 9, 10] }
};

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function generateAddition(diffKey) {
  const cfg = GRADE_CONFIGS[diffKey] || GRADE_CONFIGS.grado1_facil;
  const a = randInt(cfg.min, Math.max(cfg.min + 1, Math.floor(cfg.max * 0.65)));
  const b = randInt(cfg.min, Math.max(cfg.min + 1, cfg.max - a));
  return {
    question: `${a} + ${b} = ?`,
    answer: a + b,
    type: 'add'
  };
}

export function generateSubtraction(diffKey) {
  const cfg = GRADE_CONFIGS[diffKey] || GRADE_CONFIGS.grado1_facil;
  const a = randInt(Math.max(cfg.min + 2, Math.floor(cfg.max * 0.35)), cfg.max);
  const b = randInt(cfg.min, a); // Siempre minuendo >= sustraendo
  return {
    question: `${a} - ${b} = ?`,
    answer: a - b,
    type: 'sub'
  };
}

export function generateMultiplication(diffKey) {
  const cfg = GRADE_CONFIGS[diffKey] || GRADE_CONFIGS.grado2_mult_intro;
  const table = pickRandom(cfg.multTables);
  const factor = randInt(1, 10);
  return {
    question: `${table} × ${factor} = ?`,
    answer: table * factor,
    type: 'mult'
  };
}

export function generateMissingNumber(diffKey) {
  const cfg = GRADE_CONFIGS[diffKey] || GRADE_CONFIGS.grado1_reto;
  if (Math.random() < 0.55) {
    const a = randInt(cfg.min, Math.max(cfg.min + 1, Math.floor(cfg.max * 0.6)));
    const unknown = randInt(1, Math.max(2, cfg.max - a));
    return {
      question: `${a} + [ ? ] = ${a + unknown}`,
      answer: unknown,
      type: 'missing'
    };
  }
  const total = randInt(Math.max(cfg.min + 3, Math.floor(cfg.max * 0.45)), cfg.max);
  const unknown = randInt(1, total - 1);
  return {
    question: `${total} - [ ? ] = ${total - unknown}`,
    answer: unknown,
    type: 'missing'
  };
}

export function generateProblemForTheme(theme, forceOp = null) {
  const op = forceOp || pickRandom(theme.ops || ['add']);
  const diffKey = theme.difficultyKey || 'grado1_facil';

  switch (op) {
    case 'sub':
      return generateSubtraction(diffKey);
    case 'mult':
      return generateMultiplication(diffKey);
    case 'missing':
      return generateMissingNumber(diffKey);
    case 'add':
    default:
      return generateAddition(diffKey);
  }
}

/**
 * Genera más de 20 problemas por mundo (5 para puertas principales + 16 para herramientas/cofres/mejoras).
 */
export function generateWorldPuzzles(theme) {
  const doors = [];
  for (let i = 0; i < 5; i++) {
    doors.push(generateProblemForTheme(theme));
  }

  const tools = [];
  for (let i = 0; i < 16; i++) {
    tools.push(generateProblemForTheme(theme));
  }

  return {
    doors, // 5 problemas para pasar de sección a sección
    tools  // 16 problemas para adquirir herramientas, abrir cofres y ganar vida
  };
}
