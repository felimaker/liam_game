/**
 * storageDB.js
 * Base de datos local ligera en el navegador (IndexedDB con respaldo en localStorage)
 * para guardar partidas, nombre del avatar, monedas, llaves, cristales, armas, configuraciones y avance.
 */

const DB_NAME = 'LiamOne_LiteDB';
const DB_VERSION = 4;
const STORE_NAME = 'player_progress';
const FALLBACK_KEY = 'liam_one_lite_db_v4';

export const DEFAULT_CHARACTER = {
  avatarName: 'Liam',
  bodyStyle: 'cubico',
  viewMode: 'first_person',
  skinColor: '#f1c27d',
  shirtColor: '#0ea5e9',
  pantsColor: '#1e3a8a',
  hairColor: '#451a03',
  hat: 'none',
  back: 'cape',
  stats: {
    vitality: 1,
    agility: 1,
    jump: 1,
    power: 1
  }
};

export const DEFAULT_SETTINGS = {
  showMinimap: true,
  adaptiveDifficulty: true,
  musicEnabled: true,
  ageGroup: '6-8',   // '6-8' | '9-11' | '12-14' | '15-17'
  textSize: 'grande', // 'normal' | 'grande' | 'extra'
  keybinds: {
    interact: 'KeyF',
    respawn: 'KeyT',
    camera: 'KeyV',
    shop: 'KeyB',
    attack: 'KeyE'
  }
};

const DEFAULT_SAVE = {
  id: 'main_profile',
  unlockedWorld: 1,
  currentWorld: 1,
  coins: 25,
  crystals: {
    add: 0,
    sub: 0,
    mult: 0,
    div: 0
  },
  purchasedWeapons: ['sword'],
  weaponLevels: { sword: 1, pistol: 1, spear: 1, freezer: 1, pickaxe: 1 },
  unlockedAccessories: ['none', 'cape'],
  character: structuredClone(DEFAULT_CHARACTER),
  settings: structuredClone(DEFAULT_SETTINGS),
  totalProblemsSolved: 0,
  totalMonstersDefeated: 0,
  worldStats: {}
};

function normalizeCharacter(charObj = {}) {
  const merged = {
    ...DEFAULT_CHARACTER,
    ...charObj,
    stats: { ...DEFAULT_CHARACTER.stats, ...(charObj.stats || {}) }
  };
  if (merged.bodyStyle !== 'cubico' && merged.bodyStyle !== 'clasico') merged.bodyStyle = 'cubico';
  if (merged.viewMode !== 'first_person' && merged.viewMode !== 'third_person') merged.viewMode = 'first_person';
  if (!merged.avatarName || !merged.avatarName.trim()) merged.avatarName = 'Liam';
  return merged;
}

class LiteDatabase {
  constructor() {
    this.db = null;
    this.cache = null;
  }

  async init() {
    if (this.db) return this.cache;

    try {
      this.db = await new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });

      const saved = await this._readIDB('main_profile');
      if (saved) {
        this.cache = {
          ...DEFAULT_SAVE,
          ...saved,
          crystals: { ...DEFAULT_SAVE.crystals, ...(saved.crystals || {}) },
          settings: {
            ...DEFAULT_SETTINGS,
            ...(saved.settings || {}),
            keybinds: { ...DEFAULT_SETTINGS.keybinds, ...(saved.settings?.keybinds || {}) }
          },
          character: normalizeCharacter(saved.character)
        };
      } else {
        this.cache = structuredClone(DEFAULT_SAVE);
        await this._writeIDB(this.cache);
      }
    } catch {
      try {
        const raw = localStorage.getItem(FALLBACK_KEY);
        const parsed = raw ? JSON.parse(raw) : {};
        this.cache = {
          ...DEFAULT_SAVE,
          ...parsed,
          crystals: { ...DEFAULT_SAVE.crystals, ...(parsed.crystals || {}) },
          settings: {
            ...DEFAULT_SETTINGS,
            ...(parsed.settings || {}),
            keybinds: { ...DEFAULT_SETTINGS.keybinds, ...(parsed.settings?.keybinds || {}) }
          },
          character: normalizeCharacter(parsed.character)
        };
      } catch {
        this.cache = structuredClone(DEFAULT_SAVE);
      }
    }
    return this.cache;
  }

  _readIDB(key) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  _writeIDB(data) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(data);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  getData() {
    if (!this.cache) this.cache = structuredClone(DEFAULT_SAVE);
    return this.cache;
  }

  async save(partial) {
    this.cache = { ...this.getData(), ...partial };
    try {
      localStorage.setItem(FALLBACK_KEY, JSON.stringify(this.cache));
    } catch { /* ignore */ }
    if (this.db) {
      try { await this._writeIDB(this.cache); } catch { /* ignore */ }
    }
    return this.cache;
  }

  async recordWorldCompletion(worldId, { stars, timeSeconds, problemsSolved, monstersDefeated, coinsEarned }) {
    const data = this.getData();
    const prev = data.worldStats[worldId] || { stars: 0, bestTime: Infinity, problemsSolved: 0 };

    const updatedStats = {
      ...data.worldStats,
      [worldId]: {
        completed: true,
        stars: Math.max(prev.stars, stars),
        bestTime: Math.min(prev.bestTime, Math.round(timeSeconds)),
        problemsSolved: Math.max(prev.problemsSolved, problemsSolved)
      }
    };

    const nextUnlocked = Math.min(20, Math.max(data.unlockedWorld, worldId + 1));

    return this.save({
      unlockedWorld: nextUnlocked,
      currentWorld: nextUnlocked,
      coins: (data.coins || 0) + (coinsEarned || 0),
      totalProblemsSolved: data.totalProblemsSolved + problemsSolved,
      totalMonstersDefeated: data.totalMonstersDefeated + monstersDefeated,
      worldStats: updatedStats
    });
  }

  async resetProgress() {
    this.cache = structuredClone(DEFAULT_SAVE);
    return this.save(this.cache);
  }
}

export const db = new LiteDatabase();
