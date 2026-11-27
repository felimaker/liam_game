/**
 * storageDB.js
 * Base de datos temporal/local ligera (IndexedDB con respaldo en localStorage)
 * para guardar progreso de los 20 mundos, personalización del héroe, atributos RPG y vista.
 */

const DB_NAME = 'MathObby3D_LiteDB';
const DB_VERSION = 2;
const STORE_NAME = 'player_progress';
const FALLBACK_KEY = 'math_obby_3d_lite_db_v2';

export const DEFAULT_CHARACTER = {
  bodyStyle: 'minecraft', // 'minecraft' | 'roblox'
  viewMode: 'minecraft_1st', // 'minecraft_1st' | 'roblox_3rd'
  skinColor: '#f1c27d',
  shirtColor: '#0ea5e9',
  pantsColor: '#1e3a8a',
  hairColor: '#451a03',
  hat: 'none', // 'none' | 'crown' | 'helmet' | 'ninja' | 'pirate'
  back: 'cape', // 'none' | 'cape' | 'jetpack' | 'wings'
  stats: {
    vitality: 1, // +1 corazón por punto extra
    agility: 1,  // +velocidad
    jump: 1,     // +altura de salto
    power: 1     // +daño con herramientas
  }
};

const DEFAULT_SAVE = {
  id: 'main_profile',
  unlockedWorld: 1,
  currentWorld: 1,
  selectedSkin: 'steve_azul',
  character: structuredClone(DEFAULT_CHARACTER),
  totalProblemsSolved: 0,
  totalMonstersDefeated: 0,
  worldStats: {}
};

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
          character: {
            ...DEFAULT_CHARACTER,
            ...(saved.character || {}),
            stats: { ...DEFAULT_CHARACTER.stats, ...(saved.character?.stats || {}) }
          }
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
          character: {
            ...DEFAULT_CHARACTER,
            ...(parsed.character || {}),
            stats: { ...DEFAULT_CHARACTER.stats, ...(parsed.character?.stats || {}) }
          }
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
    if (!this.cache) {
      this.cache = structuredClone(DEFAULT_SAVE);
    }
    return this.cache;
  }

  async save(partial) {
    this.cache = { ...this.getData(), ...partial };
    try {
      localStorage.setItem(FALLBACK_KEY, JSON.stringify(this.cache));
    } catch { /* ignore */ }
    if (this.db) {
      try {
        await this._writeIDB(this.cache);
      } catch { /* ignore */ }
    }
    return this.cache;
  }

  async recordWorldCompletion(worldId, { stars, timeSeconds, problemsSolved, monstersDefeated }) {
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
