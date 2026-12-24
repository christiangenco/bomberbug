/**
 * Plays the game's sound effects through Web Audio.
 *
 * A phone only lets a page make sound after a tap, and then only through an
 * AudioContext that the tap started. Sounds started by the game timer play
 * through that same context. No sound fault may ever stop the game.
 */
const GESTURES = ['pointerup', 'touchend', 'click', 'keydown'];

export class SoundManager {
  constructor() {
    this.files = new Map();   // name -> fetched bytes
    this.sounds = new Map();  // name -> decoded AudioBuffer
    this.loads = new Map();
    this.context = null;
    this.muted = false;
    this.volume = 0.5;
  }

  /**
   * Start sound on the first tap, click or key press, and again after the
   * phone has interrupted it.
   * @returns {() => void} stops listening
   */
  listen(target = document) {
    const unlock = () => this.unlock();
    GESTURES.forEach(type => target.addEventListener(type, unlock, true));
    return () => GESTURES.forEach(type => target.removeEventListener(type, unlock, true));
  }

  /** Must run inside a tap or key press. */
  unlock() {
    try {
      if (!this.context) {
        const Context = window.AudioContext || window.webkitAudioContext;
        if (!Context) return;
        this.context = new Context();
        this.files.forEach((_, name) => this._decode(name));
      }
      if (this.context.state !== 'running') {
        this.context.resume()?.catch(() => {});
        // An iPhone needs a sound started inside the tap itself.
        const source = this.context.createBufferSource();
        source.buffer = this.context.createBuffer(1, 1, 22050);
        source.connect(this.context.destination);
        source.start();
      }
    } catch {
      // No sound, but the game goes on.
    }
  }

  /**
   * Fetch sound files.
   * @param {string[]} names - Sound names (without path/extension)
   * @param {string} [basePath='/sound']
   * @returns {Promise<unknown>} settles when every file loaded or failed
   */
  preload(names, basePath = '/sound') {
    return Promise.all(names.map(name => {
      if (!this.loads.has(name)) {
        this.loads.set(name, this._load(name, `${basePath}/${name}.mp3`));
      }
      return this.loads.get(name);
    }));
  }

  /** A sound that cannot be loaded stays silent and is tried again next time. */
  async _load(name, path) {
    try {
      const response = await fetch(path);
      if (!response.ok) throw new Error(`${response.status} ${path}`);
      this.files.set(name, await response.arrayBuffer());
      await this._decode(name);
    } catch {
      this.loads.delete(name);
    }
  }

  async _decode(name) {
    if (!this.context || this.sounds.has(name)) return;
    try {
      // The callback form works on every Safari. It uses up the bytes: copy them.
      const bytes = this.files.get(name).slice(0);
      const buffer = await new Promise((resolve, reject) => {
        this.context.decodeAudioData(bytes, resolve, reject)?.catch(() => {});
      });
      this.sounds.set(name, buffer);
    } catch {
      // This one stays silent.
    }
  }

  /** Play a sound by name. Sounds may overlap. */
  play(name) {
    const buffer = this.sounds.get(name);
    // A sound started while the context is locked or interrupted would wait,
    // and then they would all play at once.
    if (this.muted || !buffer || this.context?.state !== 'running') return;
    try {
      const source = this.context.createBufferSource();
      const gain = this.context.createGain();
      gain.gain.value = this.volume;
      source.buffer = buffer;
      source.connect(gain);
      gain.connect(this.context.destination);
      source.start();
    } catch {
      // Ignore errors
    }
  }

  setMuted(muted) {
    this.muted = muted;
  }

  /** Set global volume (0-1). */
  setVolume(volume) {
    this.volume = Math.max(0, Math.min(1, volume));
  }
}

// Singleton instance for the app
export const soundManager = new SoundManager();
