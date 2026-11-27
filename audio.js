/**
 * audio.js
 * Sintetizador procedural estilo arcade/Roblox/Minecraft usando Web Audio API nativa.
 */

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  _playTone({ freq, endFreq = null, duration = 0.15, type = 'sine', volume = 0.2, delay = 0 }) {
    if (this.muted) return;
    this.init();

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(endFreq, 20), now + duration);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  jump() {
    this._playTone({ freq: 220, endFreq: 540, duration: 0.16, type: 'triangle', volume: 0.2 });
  }

  respawn() {
    this._playTone({ freq: 380, endFreq: 110, duration: 0.28, type: 'sawtooth', volume: 0.15 });
    this._playTone({ freq: 260, endFreq: 420, duration: 0.18, type: 'sine', volume: 0.14, delay: 0.22 });
  }

  beep() {
    this._playTone({ freq: 780, endFreq: 680, duration: 0.06, type: 'square', volume: 0.09 });
  }

  success() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this._playTone({ freq, duration: 0.17, type: 'triangle', volume: 0.18, delay: idx * 0.065 });
    });
  }

  error() {
    this._playTone({ freq: 160, endFreq: 110, duration: 0.18, type: 'sawtooth', volume: 0.18 });
    this._playTone({ freq: 130, endFreq: 95, duration: 0.22, type: 'sawtooth', volume: 0.18, delay: 0.12 });
  }

  doorOpen() {
    this._playTone({ freq: 110, endFreq: 240, duration: 0.42, type: 'sawtooth', volume: 0.14 });
    this._playTone({ freq: 440, endFreq: 660, duration: 0.2, type: 'sine', volume: 0.12, delay: 0.14 });
  }

  victory() {
    const melody = [
      { freq: 523.25, delay: 0.0, duration: 0.14 },
      { freq: 659.25, delay: 0.14, duration: 0.14 },
      { freq: 783.99, delay: 0.28, duration: 0.14 },
      { freq: 1046.5, delay: 0.44, duration: 0.42 },
      { freq: 783.99, delay: 0.62, duration: 0.14 },
      { freq: 1046.5, delay: 0.78, duration: 0.55 }
    ];
    melody.forEach((n) => {
      this._playTone({ freq: n.freq, duration: n.duration, type: 'triangle', volume: 0.22, delay: n.delay });
    });
  }

  // --- Nuevos sonidos para herramientas, combate y vida ---
  swordSwing() {
    this._playTone({ freq: 480, endFreq: 140, duration: 0.12, type: 'triangle', volume: 0.16 });
  }

  laserShoot() {
    this._playTone({ freq: 920, endFreq: 260, duration: 0.14, type: 'square', volume: 0.12 });
  }

  spearThrow() {
    this._playTone({ freq: 600, endFreq: 220, duration: 0.18, type: 'sawtooth', volume: 0.12 });
  }

  monsterHit() {
    this._playTone({ freq: 240, endFreq: 80, duration: 0.15, type: 'square', volume: 0.18 });
  }

  chestOpen() {
    this._playTone({ freq: 392, duration: 0.12, type: 'triangle', volume: 0.18, delay: 0 });
    this._playTone({ freq: 523.25, duration: 0.14, type: 'triangle', volume: 0.18, delay: 0.08 });
    this._playTone({ freq: 783.99, duration: 0.25, type: 'triangle', volume: 0.2, delay: 0.16 });
  }

  hurt() {
    this._playTone({ freq: 190, endFreq: 75, duration: 0.22, type: 'sawtooth', volume: 0.22 });
  }

  heartPickup() {
    this._playTone({ freq: 587.33, duration: 0.12, type: 'sine', volume: 0.18, delay: 0 });
    this._playTone({ freq: 880, duration: 0.22, type: 'sine', volume: 0.2, delay: 0.1 });
  }
}

export const sound = new SoundEngine();
