import test from 'node:test';
import assert from 'node:assert/strict';
import { AudioSynth } from '../src/engine/audioSynth.js';

function createMockAudioContext() {
  const created = { oscillators: 0, gains: 0, filters: 0, buffers: 0 };
  const makeGain = () => ({
    gain: {
      value: 1,
      setValueAtTime() {},
      linearRampToValueAtTime() {},
      exponentialRampToValueAtTime() {}
    },
    connect() {}
  });
  const makeOsc = () => {
    created.oscillators++;
    return {
      type: 'sine',
      frequency: {
        value: 440,
        setValueAtTime() {},
        exponentialRampToValueAtTime() {},
        linearRampToValueAtTime() {}
      },
      connect() {},
      start() {},
      stop() {}
    };
  };
  const makeFilter = () => {
    created.filters++;
    return {
      type: 'lowpass',
      frequency: { value: 1000, setValueAtTime() {}, exponentialRampToValueAtTime() {} },
      Q: { value: 1, setValueAtTime() {} },
      connect() {}
    };
  };
  const ctx = {
    state: 'running',
    currentTime: 0,
    sampleRate: 44100,
    destination: {},
    resume() {
      this.state = 'running';
      return Promise.resolve();
    },
    createGain() {
      created.gains++;
      return makeGain();
    },
    createOscillator: makeOsc,
    createBiquadFilter: makeFilter,
    createBuffer(_ch, len) {
      created.buffers++;
      return {
        getChannelData() {
          return new Float32Array(len);
        }
      };
    },
    createBufferSource() {
      return {
        buffer: null,
        loop: false,
        connect() {},
        start() {},
        stop() {}
      };
    }
  };
  return { ctx, created };
}

test('AudioSynth clamps volume levels and toggles mute cleanly without AudioContext', () => {
  const synth = new AudioSynth();
  synth.setMasterVolume(1.8);
  assert.equal(synth.masterVolume, 1);
  synth.setMasterVolume(-0.4);
  assert.equal(synth.masterVolume, 0);

  synth.setSfxVolume(2.5);
  assert.equal(synth.sfxVolume, 1);
  synth.setAmbientVolume(-1);
  assert.equal(synth.ambientVolume, 0);

  synth.setMuted(true);
  assert.equal(synth.isMuted, true);
  assert.equal(synth.canPlaySfx(), false);
});

test('AudioSynth triggers core SFX cues safely and respects mute flag', () => {
  const synth = new AudioSynth();
  const { ctx, created } = createMockAudioContext();
  synth.ctx = ctx;
  synth.masterGain = ctx.createGain();
  synth.sfxGain = ctx.createGain();
  synth.ambientGain = ctx.createGain();

  synth.setMuted(false);
  synth.playVoiceBlip(135, 0);
  synth.playThud(1.0);
  synth.playCoin();
  synth.playExplosion();
  synth.playLaser();
  synth.playWishChime(true);
  synth.playWishChime(false);
  synth.playButton();
  synth.playResurrectionChime();
  synth.playHeartbeat();
  synth.playOutcomeCue('CINEMATIC', true, false);
  synth.playOutcomeCue('LETHAL', false, false);
  assert.ok(created.oscillators >= 10, `Expected >= 10 oscillators created, got ${created.oscillators}`);

  const beforeMuted = created.oscillators;
  synth.setMuted(true);
  synth.playThud(1.0);
  synth.playCoin();
  assert.equal(created.oscillators, beforeMuted);

  synth.setMuted(false);
  ctx.state = 'suspended';
  const origResume = ctx.resume;
  ctx.resume = () => Promise.resolve();
  const beforeSuspended = created.oscillators;
  synth.playCarCrash();
  assert.equal(created.oscillators, beforeSuspended);
  ctx.resume = origResume;
});

test('AudioSynth startAmbientMusic and stopAmbientMusic manage interval lifecycle cleanly', () => {
  const synth = new AudioSynth();
  const { ctx } = createMockAudioContext();
  synth.ctx = ctx;
  synth.ambientGain = ctx.createGain();

  synth.startAmbientMusic();
  assert.ok(synth.ambientInterval !== null);
  synth.stopAmbientMusic();
  assert.equal(synth.ambientInterval, null);
});
