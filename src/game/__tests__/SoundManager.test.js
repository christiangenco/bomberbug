import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { SoundManager, soundManager } from '../SoundManager.js';

let started;

class MockContext {
  constructor() {
    this.state = 'suspended';
    this.destination = {};
  }
  resume() {
    this.state = 'running';
    return Promise.resolve();
  }
  createBuffer() {
    return { silent: true };
  }
  createBufferSource() {
    return { connect() {}, start() { started.push(this); } };
  }
  createGain() {
    return { gain: { value: 1 }, connect() {} };
  }
  decodeAudioData(bytes, resolve) {
    resolve({ length: bytes.byteLength });
  }
}

const effects = () => started.filter(source => !source.buffer.silent);

describe('SoundManager', () => {
  let sm;

  beforeEach(() => {
    started = [];
    vi.stubGlobal('AudioContext', MockContext);
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve({
      ok: true,
      arrayBuffer: () => Promise.resolve(new ArrayBuffer(4)),
    })));
    sm = new SoundManager();
  });

  afterEach(() => vi.unstubAllGlobals());

  it('starts with nothing loaded, unmuted, at half volume', () => {
    expect(sm.sounds.size).toBe(0);
    expect(sm.context).toBeNull();
    expect(sm.muted).toBe(false);
    expect(sm.volume).toBe(0.5);
  });

  it('makes one audio context at the first tap and keeps it', () => {
    const stop = sm.listen(document);
    expect(sm.context).toBeNull();
    document.body.dispatchEvent(new Event('touchend', { bubbles: true }));
    const context = sm.context;
    expect(context.state).toBe('running');
    document.body.click();
    expect(sm.context).toBe(context);
    stop();
  });

  it('plays sounds fetched before the first tap', async () => {
    await sm.preload(['explosion']);
    expect(fetch).toHaveBeenCalledWith('/sound/explosion.mp3');
    sm.unlock();
    await Promise.resolve();
    sm.play('explosion');
    expect(effects()).toHaveLength(1);
  });

  it('plays sounds fetched after the first tap, at the set volume', async () => {
    sm.unlock();
    await sm.preload(['explosion'], '/assets/audio');
    expect(fetch).toHaveBeenCalledWith('/assets/audio/explosion.mp3');
    let gain;
    const make = sm.context.createGain.bind(sm.context);
    sm.context.createGain = () => (gain = make());
    sm.setVolume(0.8);
    sm.play('explosion');
    expect(gain.gain.value).toBe(0.8);
    expect(effects()).toHaveLength(1);
  });

  it('keeps no sounds back while the phone has stopped the audio', async () => {
    sm.unlock();
    await sm.preload(['explosion']);
    sm.context.state = 'interrupted';
    sm.play('explosion');
    expect(effects()).toHaveLength(0);
  });

  it('plays nothing while muted', async () => {
    sm.unlock();
    await sm.preload(['explosion']);
    sm.setMuted(true);
    sm.play('explosion');
    expect(effects()).toHaveLength(0);
  });

  it('fetches each sound only once', async () => {
    await sm.preload(['explosion']);
    await sm.preload(['explosion']);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['the request fails', () => Promise.reject(new TypeError('offline'))],
    ['the file is missing', () => Promise.resolve({ ok: false, status: 404 })],
  ])('carries on when %s, and tries again later', async (_, failure) => {
    sm.unlock();
    fetch.mockImplementationOnce(failure);
    await sm.preload(['explosion']);
    expect(() => sm.play('explosion')).not.toThrow();
    expect(sm.sounds.size).toBe(0);

    await sm.preload(['explosion']);
    expect(sm.sounds.has('explosion')).toBe(true);
  });

  it('carries on when a file cannot be decoded', async () => {
    sm.unlock();
    sm.context.decodeAudioData = (bytes, resolve, reject) => reject(new Error('bad file'));
    await sm.preload(['explosion']);
    expect(sm.sounds.size).toBe(0);
    expect(() => sm.play('explosion')).not.toThrow();
  });

  it('carries on without Web Audio', async () => {
    vi.stubGlobal('AudioContext', undefined);
    expect(() => sm.unlock()).not.toThrow();
    await sm.preload(['explosion']);
    expect(() => sm.play('explosion')).not.toThrow();
  });

  it('carries on when the audio context cannot be made', () => {
    vi.stubGlobal('AudioContext', class { constructor() { throw new Error('no audio'); } });
    expect(() => sm.unlock()).not.toThrow();
  });

  it('clamps the volume to 0-1', () => {
    sm.setVolume(-0.5);
    expect(sm.volume).toBe(0);
    sm.setVolume(1.5);
    expect(sm.volume).toBe(1);
  });

  it('exports a singleton instance', () => {
    expect(soundManager).toBeInstanceOf(SoundManager);
  });
});
