import { generateProblem, adaptiveState } from './mathEngine.js';

/**
 * minigames.js
 * Controlador de Minijuegos, Métodos Lógicos y Desafío del Jefe Final:
 *  - Sala de Entrenamiento (Dispara al resultado · 3 seguidas = Llave Dorada)
 *  - Puente Numérico (Secuencias)
 *  - Deducción de los 3 Cofres (Pistas del Robot)
 *  - Equilibrio Matemático (Balanza)
 *  - Memoria Matemática (Parejas)
 *  - Laboratorio de Pociones (Escudos y Vida)
 *  - Desafío del Jefe Final (3 escudos)
 */

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function launchMinigame(type, { theme, containerEl, robotSay, sound, onReward, onClose }) {
  containerEl.innerHTML = '';

  if (type === 'training') {
    runTrainingRange({ theme, containerEl, robotSay, sound, onReward, onClose });
  } else if (type === 'sequence') {
    runSequenceBridge({ theme, containerEl, robotSay, sound, onReward, onClose });
  } else if (type === 'deduction') {
    runChestDeduction({ theme, containerEl, robotSay, sound, onReward, onClose });
  } else if (type === 'balance') {
    runMathBalance({ theme, containerEl, robotSay, sound, onReward, onClose });
  } else if (type === 'memory') {
    runMathMemory({ theme, containerEl, robotSay, sound, onReward, onClose });
  } else if (type === 'potions') {
    runPotionLab({ theme, containerEl, robotSay, sound, onReward, onClose });
  } else if (type === 'boss') {
    runBossChallenge({ theme, containerEl, robotSay, sound, onReward, onClose });
  }
}

function runTrainingRange({ theme, containerEl, robotSay, sound, onReward, onClose }) {
  let streak = 0;

  function renderRound() {
    const op = theme.ops[Math.floor(Math.random() * theme.ops.length)];
    const prob = generateProblem(theme.difficultyKey, op);
    const ans = prob.answer;
    const opts = new Set([ans]);
    while (opts.size < 3) {
      const cand = ans + randInt(-5, 5);
      if (cand >= 0 && cand !== ans) opts.add(cand);
    }
    const choices = shuffle(Array.from(opts));

    containerEl.innerHTML = `
      <div class="text-center">
        <div class="text-sm font-extrabold uppercase text-amber-300 mb-1">🎯 Sala de Entrenamiento · Racha: ${streak}/3</div>
        <p class="game-readable text-slate-200 mb-3">Acierta 3 seguidas para ganar una <b>Llave Dorada 🗝️</b></p>
        <div class="bg-slate-950 border-2 border-slate-700 rounded-2xl py-4 px-3 mb-4 text-4xl font-extrabold text-yellow-300">
          ${prob.question}
        </div>
        <div class="grid grid-cols-3 gap-3 mb-3">
          ${choices.map((c) => `
            <button data-val="${c}" class="target-btn arcade-btn btn-blue py-4 rounded-2xl font-extrabold text-2xl border-2 border-sky-300 cursor-pointer">
              🎯 ${c}
            </button>
          `).join('')}
        </div>
        <div id="mg-feedback" class="game-readable font-bold text-sky-300 min-h-[24px]"></div>
      </div>
    `;

    containerEl.querySelectorAll('.target-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = Number(btn.dataset.val);
        if (val === ans) {
          sound.success();
          adaptiveState.recordAnswer(true);
          streak++;
          onReward({ coins: 10 });
          if (streak >= 3) {
            onReward({ key: 'gold', coins: 15, message: '🗝️ ¡3 seguidas! Ganaste una Llave Dorada + 25 🪙' });
            robotSay('¡Increíble puntería! Aquí tienes tu Llave Dorada.');
            onClose(true);
          } else {
            robotSay(`¡Bien! Llevas ${streak} de 3 seguidas (+10 🪙).`);
            renderRound();
          }
        } else {
          sound.error();
          adaptiveState.recordAnswer(false);
          streak = 0;
          document.getElementById('mg-feedback').textContent = `🤖 Pista de Bit-Bot: ${prob.hint}`;
          robotSay(prob.hint);
        }
      });
    });
  }

  renderRound();
}

function runSequenceBridge({ containerEl, robotSay, sound, onReward, onClose }) {
  const step = randInt(2, 6);
  const start = randInt(1, 10);
  const seq = [start, start + step, start + step * 2, start + step * 3];
  const answer = start + step * 4;
  const opts = shuffle([answer, answer + step, Math.max(1, answer - 2)]);

  containerEl.innerHTML = `
    <div class="text-center">
      <div class="text-sm font-extrabold uppercase text-sky-300 mb-1">🌉 Puente Numérico · Secuencias</div>
      <p class="game-readable text-slate-200 mb-3">Elige el número que completa la secuencia para ganar una <b>Llave Azul 🗝️</b></p>
      <div class="bg-slate-950 border-2 border-sky-500/50 rounded-2xl py-4 px-3 mb-4 text-3xl font-extrabold text-white tracking-wider">
        ${seq.join(', ')}, <span class="text-yellow-300">[ ? ]</span>
      </div>
      <div class="grid grid-cols-3 gap-3 mb-2">
        ${opts.map((o) => `
          <button data-val="${o}" class="seq-btn arcade-btn btn-slate py-3.5 rounded-2xl font-extrabold text-2xl border-2 border-slate-500 cursor-pointer">
            ${o}
          </button>
        `).join('')}
      </div>
      <div id="mg-feedback" class="game-readable font-bold text-amber-300 min-h-[24px]"></div>
    </div>
  `;

  containerEl.querySelectorAll('.seq-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (Number(btn.dataset.val) === answer) {
        sound.success();
        onReward({ key: 'blue', coins: 12, message: '🗝️ ¡Puente completado! Ganaste Llave Azul + 12 🪙' });
        robotSay('¡Exacto! Descubriste el patrón numérico.');
        onClose(true);
      } else {
        sound.error();
        const hint = `Fíjate cuánto se suma entre cada número (+${step}).`;
        document.getElementById('mg-feedback').textContent = `🤖 ${hint}`;
        robotSay(hint);
      }
    });
  });
}

function runChestDeduction({ containerEl, robotSay, sound, onReward, onClose }) {
  // Ejemplo de deducción lógica con 3 cofres (Rojo, Azul, Verde)
  const chests = shuffle([
    { color: 'rojo', label: 'Cofre Rojo', icon: '🟥', op: '4 + 3', val: 7, isTreasure: false },
    { color: 'azul', label: 'Cofre Azul', icon: '🟦', op: '12 - 7', val: 5, isTreasure: false },
    { color: 'verde', label: 'Cofre Verde', icon: '🟩', op: '8 + 6', val: 14, isTreasure: true }
  ]);

  containerEl.innerHTML = `
    <div class="text-center">
      <div class="text-sm font-extrabold uppercase text-purple-300 mb-1">🕵️ Método Lógico: Deducción</div>
      <div class="bg-slate-950 border border-purple-500/50 rounded-2xl p-3.5 mb-4 text-left game-readable space-y-1.5 text-slate-100">
        <div class="font-bold text-purple-300 mb-1">🤖 Pistas de Bit-Bot:</div>
        <div>1️⃣ El tesoro <b>no</b> está en el cofre rojo.</div>
        <div>2️⃣ El cofre azul tiene una resta cuyo resultado es <b>5</b> (sin tesoro).</div>
        <div>3️⃣ El tesoro está en el cofre cuya suma es <b>mayor que 10</b>.</div>
      </div>
      <div class="grid grid-cols-3 gap-2.5">
        ${chests.map((c) => `
          <button data-win="${c.isTreasure}" class="ded-btn arcade-btn btn-slate p-3 rounded-2xl border-2 border-slate-500 flex flex-col items-center cursor-pointer">
            <span class="text-3xl mb-1">${c.icon}</span>
            <span class="text-xs font-bold">${c.label}</span>
            <span class="text-sm font-extrabold text-yellow-300 mt-1">${c.op}</span>
          </button>
        `).join('')}
      </div>
      <div id="mg-feedback" class="text-xs font-bold text-rose-300 mt-2 min-h-[18px]"></div>
    </div>
  `;

  containerEl.querySelectorAll('.ded-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.win === 'true') {
        sound.chestOpen();
        onReward({ coins: 25, crystal: 'add', message: '💎 ¡Deducción perfecta! +25 🪙 y 1 Cristal de Suma' });
        robotSay('¡Brillante razonamiento lógico!');
        onClose(true);
      } else {
        sound.error();
        document.getElementById('mg-feedback').textContent = '🤖 Lee otra vez las 3 pistas con calma.';
      }
    });
  });
}

function runMathBalance({ containerEl, robotSay, sound, onReward, onClose }) {
  const leftA = randInt(5, 14);
  const rightA = randInt(4, 10);
  const rightB = randInt(6, 12);
  const total = rightA + rightB;
  const answer = total - leftA;
  const opts = shuffle([answer, answer + 2, Math.max(1, answer - 3)]);

  containerEl.innerHTML = `
    <div class="text-center">
      <div class="text-sm font-extrabold uppercase text-amber-300 mb-1">⚖️ Equilibrio Matemático</div>
      <p class="game-readable text-slate-200 mb-3">Iguala ambos lados de la balanza para ganar <b>+1 Escudo 🛡️</b></p>
      <div class="bg-slate-950 border-2 border-amber-500/50 rounded-2xl py-4 px-3 mb-4 text-3xl font-extrabold text-yellow-300">
        ${leftA} + [ ? ] &nbsp;=&nbsp; ${rightA} + ${rightB}
      </div>
      <div class="grid grid-cols-3 gap-3">
        ${opts.map((o) => `
          <button data-val="${o}" class="bal-btn arcade-btn btn-amber py-3.5 rounded-2xl font-extrabold text-xl border border-amber-300 cursor-pointer">
            ${o}
          </button>
        `).join('')}
      </div>
      <div id="mg-feedback" class="text-xs font-bold text-sky-300 mt-2 min-h-[18px]"></div>
    </div>
  `;

  containerEl.querySelectorAll('.bal-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (Number(btn.dataset.val) === answer) {
        sound.success();
        onReward({ shield: 1, coins: 15, message: '🛡️ ¡Balanza equilibrada! +1 Escudo y +15 🪙' });
        robotSay('¡Excelente! Ambos lados pesan igual.');
        onClose(true);
      } else {
        sound.error();
        document.getElementById('mg-feedback').textContent = `🤖 Pista: El lado derecho suma ${total}.`;
      }
    });
  });
}

function runMathMemory({ theme, containerEl, robotSay, sound, onReward, onClose }) {
  const pairs = [];
  const usedAns = new Set();
  while (pairs.length < 3) {
    const p = generateProblem(theme.difficultyKey, theme.ops[0] || 'add');
    if (!usedAns.has(p.answer)) {
      usedAns.add(p.answer);
      pairs.push(p);
    }
  }

  const cards = shuffle([
    ...pairs.map((p, i) => ({ id: i, text: p.question.replace(' = ?', ''), matched: false })),
    ...pairs.map((p, i) => ({ id: i, text: String(p.answer), matched: false }))
  ]);

  let selectedIdx = null;
  let matches = 0;

  function render() {
    containerEl.innerHTML = `
      <div class="text-center">
        <div class="text-sm font-extrabold uppercase text-emerald-300 mb-1">🧠 Memoria Matemática (${matches}/3)</div>
        <p class="game-readable text-slate-200 mb-3">Une cada operación con su resultado correcto.</p>
        <div class="grid grid-cols-3 gap-2.5">
          ${cards.map((c, idx) => `
            <button data-idx="${idx}" ${c.matched ? 'disabled' : ''} class="mem-btn py-4 px-2 rounded-2xl border-2 font-extrabold text-sm md:text-base cursor-pointer ${
              c.matched
                ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                : selectedIdx === idx
                  ? 'border-yellow-400 bg-yellow-400/25 text-yellow-200'
                  : 'border-slate-600 bg-slate-800 hover:border-sky-400 text-white'
            }">
              ${c.text}
            </button>
          `).join('')}
        </div>
      </div>
    `;

    containerEl.querySelectorAll('.mem-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.idx);
        if (cards[idx].matched || selectedIdx === idx) return;
        sound.beep();

        if (selectedIdx === null) {
          selectedIdx = idx;
          render();
        } else {
          if (cards[selectedIdx].id === cards[idx].id) {
            cards[selectedIdx].matched = true;
            cards[idx].matched = true;
            matches++;
            sound.success();
            selectedIdx = null;
            if (matches === 3) {
              onReward({ crystal: 'mult', coins: 20, message: '💎 ¡Memoria completa! +20 🪙 y 1 Cristal' });
              robotSay('¡Tu memoria es genial!');
              onClose(true);
              return;
            }
          } else {
            sound.error();
            selectedIdx = null;
          }
          render();
        }
      });
    });
  }

  render();
}

function runPotionLab({ containerEl, robotSay, sound, onReward, onClose }) {
  const a = randInt(4, 12);
  const b = randInt(5, 15);
  const target = a + b;
  const ingredients = shuffle([
    { name: '🧪 Esencia Azul', val: a },
    { name: '🧪 Esencia Roja', val: b },
    { name: '🧪 Esencia Verde', val: a + 3 },
    { name: '🧪 Polvo Estelar', val: Math.max(1, b - 2) }
  ]);
  const picked = new Set();

  function render() {
    const sum = Array.from(picked).reduce((s, idx) => s + ingredients[idx].val, 0);
    containerEl.innerHTML = `
      <div class="text-center">
        <div class="text-sm font-extrabold uppercase text-rose-300 mb-1">⚗️ Laboratorio de Pociones</div>
        <p class="game-readable text-slate-200 mb-2">Combina 2 ingredientes que sumen exactamente <b class="text-yellow-300">${target}</b>.</p>
        <div class="text-lg font-extrabold mb-3 text-sky-300">Mezcla actual: ${sum} / ${target}</div>
        <div class="grid grid-cols-2 gap-2.5">
          ${ingredients.map((ing, idx) => `
            <button data-idx="${idx}" class="pot-btn p-3 rounded-2xl border-2 font-bold text-sm cursor-pointer ${
              picked.has(idx) ? 'border-emerald-400 bg-emerald-500/25' : 'border-slate-600 bg-slate-800'
            }">
              <div>${ing.name}</div>
              <div class="text-xl text-yellow-300 font-extrabold">${ing.val}</div>
            </button>
          `).join('')}
        </div>
      </div>
    `;

    containerEl.querySelectorAll('.pot-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.idx);
        if (picked.has(idx)) picked.delete(idx);
        else if (picked.size < 2) picked.add(idx);
        sound.beep();

        if (picked.size === 2) {
          const total = Array.from(picked).reduce((s, i) => s + ingredients[i].val, 0);
          if (total === target) {
            sound.heartPickup();
            onReward({ heal: 1, shield: 2, coins: 15, message: '❤️🛡️ ¡Poción perfecta! +1 Vida, +2 Escudos y +15 🪙' });
            robotSay('¡Poción creada con éxito!');
            onClose(true);
            return;
          } else {
            sound.error();
            picked.clear();
          }
        }
        render();
      });
    });
  }

  render();
}

function runBossChallenge({ theme, containerEl, robotSay, sound, onReward, onClose }) {
  let bossShields = 3;

  function renderStep() {
    const op = theme.ops[Math.floor(Math.random() * theme.ops.length)];
    const prob = generateProblem(theme.difficultyKey, op);
    let typed = '';

    containerEl.innerHTML = `
      <div class="text-center">
        <div class="text-4xl mb-1">${theme.bossIcon}</div>
        <div class="text-xs font-bold uppercase text-rose-400">JEFE FINAL: ${theme.bossName}</div>
        <div class="text-lg my-1">Escudos del Jefe: ${'🛡️'.repeat(bossShields)}${'💥'.repeat(3 - bossShields)}</div>
        <div class="bg-slate-950 border-2 border-rose-500/60 rounded-2xl py-3 px-3 mb-3 text-3xl font-extrabold text-yellow-300">
          ${prob.question}
        </div>
        <div id="boss-led" class="bg-emerald-950 border-2 border-slate-700 rounded-xl py-2 px-4 mb-3 font-mono-led text-2xl text-emerald-400 text-right">_</div>
        <div class="grid grid-cols-3 gap-2 mb-2">
          ${[1,2,3,4,5,6,7,8,9].map(n => `<button data-n="${n}" class="b-num arcade-btn btn-slate py-2 rounded-xl font-bold text-xl cursor-pointer">${n}</button>`).join('')}
          <button id="b-clr" class="arcade-btn btn-red py-2 rounded-xl font-bold text-xs cursor-pointer">BORRAR</button>
          <button data-n="0" class="b-num arcade-btn btn-slate py-2 rounded-xl font-bold text-xl cursor-pointer">0</button>
          <button id="b-ok" class="arcade-btn btn-green py-2 rounded-xl font-bold text-xs cursor-pointer">ATACAR</button>
        </div>
        <div id="mg-feedback" class="text-xs font-bold text-sky-300 min-h-[18px]"></div>
      </div>
    `;

    const led = document.getElementById('boss-led');
    containerEl.querySelectorAll('.b-num').forEach((b) => {
      b.addEventListener('click', () => {
        if (typed.length >= 4) return;
        sound.beep();
        typed += b.dataset.n;
        led.textContent = typed;
      });
    });
    document.getElementById('b-clr').addEventListener('click', () => {
      sound.beep();
      typed = '';
      led.textContent = '_';
    });
    document.getElementById('b-ok').addEventListener('click', () => {
      if (typed === '') return;
      if (Number(typed) === prob.answer) {
        sound.monsterHit();
        bossShields--;
        if (bossShields <= 0) {
          sound.victory();
          onReward({ coins: 50, crystal: 'div', message: `🏆 ¡Derrotaste a ${theme.bossName}! +50 🪙 y Portal Abierto` });
          robotSay(`¡Derrotamos a ${theme.bossName}! Cruza el portal de victoria.`);
          onClose(true);
        } else {
          robotSay(`¡Golpe directo! Solo le quedan ${bossShields} escudos.`);
          renderStep();
        }
      } else {
        sound.error();
        typed = '';
        led.textContent = '_';
        document.getElementById('mg-feedback').textContent = `🤖 Pista: ${prob.hint}`;
        robotSay(prob.hint);
      }
    });
  }

  renderStep();
}
