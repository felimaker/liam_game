/**
 * mathEngine.js
 * Motor matemático adaptativo para edades de 6 a 17 años:
 *  - Sumas, Restas (siempre >= 0), Multiplicaciones, Divisiones exactas
 *  - Incógnitas [ ? ], Ecuaciones lineales (ax + b = c), Potencias y Porcentajes
 *  - Dificultad adaptativa automática según racha de aciertos/fallos
 *  - Generador de pistas progresivas para el Compañero Robot
 */

const DIFF_PARAMS = {
  grado1_facil:  { min: 1,  max: 15,  tables: [2, 5],                 level: 1 },
  grado1_medio:  { min: 2,  max: 25,  tables: [2, 3, 5],              level: 2 },
  grado2_facil:  { min: 10, max: 50,  tables: [2, 3, 4, 5, 10],       level: 3 },
  grado2_medio:  { min: 10, max: 70,  tables: [2, 3, 4, 5, 6, 10],    level: 4 },
  grado2_reto:   { min: 15, max: 90,  tables: [2, 3, 4, 5, 6, 7, 10], level: 5 },
  grado3_facil:  { min: 15, max: 100, tables: [2, 3, 4, 5, 6, 7],     level: 6 },
  grado3_medio:  { min: 20, max: 130, tables: [2, 3, 4, 5, 6, 7, 8],  level: 7 },
  grado3_reto:   { min: 25, max: 160, tables: [2, 3, 4, 5, 6, 7, 8, 9, 10], level: 8 },
  grado4_facil:  { min: 25, max: 180, tables: [3, 4, 5, 6, 7, 8, 9],  level: 9 },
  grado4_medio:  { min: 30, max: 220, tables: [3, 4, 5, 6, 7, 8, 9, 12], level: 10 },
  grado4_reto:   { min: 40, max: 250, tables: [4, 5, 6, 7, 8, 9, 11, 12], level: 11 },
  grado5_facil:  { min: 40, max: 300, tables: [4, 6, 7, 8, 9, 12],    level: 12 },
  grado5_medio:  { min: 50, max: 400, tables: [5, 6, 7, 8, 9, 12, 15], level: 13 },
  grado6_medio:  { min: 60, max: 500, tables: [6, 7, 8, 9, 12, 15],   level: 14 },
  sec_1:         { min: 20, max: 300, tables: [6, 7, 8, 9, 12],       level: 15 },
  sec_2:         { min: 30, max: 450, tables: [7, 8, 9, 12, 15],      level: 16 },
  prep_1:        { min: 40, max: 600, tables: [8, 9, 12, 15],         level: 17 },
  prep_2:        { min: 50, max: 800, tables: [9, 12, 15, 20],        level: 18 },
  maestro_final: { min: 30, max: 500, tables: [4, 6, 7, 8, 9, 12],    level: 19 }
};

class AdaptiveMathState {
  constructor() {
    this.streak = 0;
    this.adaptiveOffset = 0; // -2 a +3
    this.ageGroup = '6-8';
  }

  setAgeGroup(ageGroup) {
    this.ageGroup = ageGroup || '6-8';
  }

  recordAnswer(isCorrect) {
    if (isCorrect) {
      this.streak++;
      if (this.streak >= 3) {
        this.adaptiveOffset = Math.min(3, this.adaptiveOffset + 1);
        this.streak = 0;
      }
    } else {
      this.streak = 0;
      this.adaptiveOffset = Math.max(-2, this.adaptiveOffset - 1);
    }
  }
}

export const adaptiveState = new AdaptiveMathState();

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function getEffectiveRange(diffKey) {
  const base = DIFF_PARAMS[diffKey] || DIFF_PARAMS.grado1_facil;
  const ageBoost =
    adaptiveState.ageGroup === '15-17' ? 1.8 :
    adaptiveState.ageGroup === '12-14' ? 1.4 :
    adaptiveState.ageGroup === '9-11'  ? 1.15 : 1.0;

  const mult = Math.max(0.65, (1 + adaptiveState.adaptiveOffset * 0.12) * ageBoost);
  return {
    min: Math.max(1, Math.round(base.min * mult)),
    max: Math.max(10, Math.round(base.max * mult)),
    tables: base.tables
  };
}

export function generateProblem(diffKey, op = 'add') {
  const cfg = getEffectiveRange(diffKey);

  if (op === 'sub') {
    const a = randInt(Math.max(cfg.min + 2, Math.floor(cfg.max * 0.35)), cfg.max);
    const b = randInt(cfg.min, a);
    return {
      question: `${a} - ${b} = ?`,
      answer: a - b,
      type: 'sub',
      hint: `Piensa cuánto falta desde ${b} para llegar a ${a}.`
    };
  }

  if (op === 'mult') {
    const t = pickRandom(cfg.tables);
    const f = randInt(2, 12);
    return {
      question: `${t} × ${f} = ?`,
      answer: t * f,
      type: 'mult',
      hint: `Suma ${t} veces el número ${f} (o recuerda la tabla del ${t}).`
    };
  }

  if (op === 'div') {
    const divisor = pickRandom(cfg.tables);
    const quotient = randInt(2, 12);
    const dividend = divisor * quotient;
    return {
      question: `${dividend} ÷ ${divisor} = ?`,
      answer: quotient,
      type: 'div',
      hint: `¿Qué número multiplicado por ${divisor} da ${dividend}?`
    };
  }

  if (op === 'missing') {
    const a = randInt(cfg.min, Math.max(cfg.min + 2, Math.floor(cfg.max * 0.6)));
    const unknown = randInt(2, Math.max(3, cfg.max - a));
    return {
      question: `${a} + [ ? ] = ${a + unknown}`,
      answer: unknown,
      type: 'missing',
      hint: `Resta ${a + unknown} - ${a} para hallar el número secreto.`
    };
  }

  if (op === 'algebra') {
    const a = randInt(2, 6);
    const x = randInt(2, 12);
    const b = randInt(1, 15);
    const c = a * x + b;
    return {
      question: `${a}x + ${b} = ${c} · x=?`,
      answer: x,
      type: 'algebra',
      hint: `Primero resta ${b} a ${c} (= ${c - b}), luego divide entre ${a}.`
    };
  }

  if (op === 'power') {
    const base = randInt(2, 12);
    return {
      question: `${base}² = ?`,
      answer: base * base,
      type: 'power',
      hint: `Multiplica ${base} × ${base}.`
    };
  }

  if (op === 'percent') {
    const pct = pickRandom([10, 20, 25, 50]);
    const whole = pickRandom([20, 40, 60, 80, 100, 120, 200]);
    return {
      question: `${pct}% de ${whole} = ?`,
      answer: (pct * whole) / 100,
      type: 'percent',
      hint: pct === 50 ? `El 50% es la mitad de ${whole}.` : `Calcula (${pct} × ${whole}) ÷ 100.`
    };
  }

  // Suma por defecto
  const a = randInt(cfg.min, Math.max(cfg.min + 1, Math.floor(cfg.max * 0.65)));
  const b = randInt(cfg.min, Math.max(cfg.min + 1, cfg.max - a));
  return {
    question: `${a} + ${b} = ?`,
    answer: a + b,
    type: 'add',
    hint: `Empieza en ${Math.max(a, b)} y suma ${Math.min(a, b)} paso a paso.`
  };
}

export function generateWorldPuzzles(theme) {
  const ops = theme.ops || ['add', 'sub'];
  const doors = [];
  for (let i = 0; i < 5; i++) {
    doors.push(generateProblem(theme.difficultyKey, pickRandom(ops)));
  }

  const tools = [];
  for (let i = 0; i < 16; i++) {
    tools.push(generateProblem(theme.difficultyKey, pickRandom(ops)));
  }

  return { doors, tools };
}
