/**
 * Web Audio API Audio Engine
 * Generates Tibetan Singing Bowl bells, Temple Gongs, and Ambient Soundscapes (Alpha, Theta, Rain)
 * without external audio files.
 */

export class AudioEngine {
  constructor() {
    this.audioCtx = null;
    this.ambientSource = null;
    this.ambientGain = null;
    this.masterGain = null;
    this.currentAmbientType = 'off';
    this.isMuted = false;
  }

  init() {
    if (!this.audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        this.audioCtx = new AudioContextClass();
        this.masterGain = this.audioCtx.createGain();
        this.masterGain.gain.setValueAtTime(0.7, this.audioCtx.currentTime);
        this.masterGain.connect(this.audioCtx.destination);
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
  }

  setMasterVolume(volume) {
    if (this.masterGain && this.audioCtx) {
      const v = Math.max(0, Math.min(1, volume));
      this.masterGain.gain.setTargetAtTime(v, this.audioCtx.currentTime, 0.05);
    }
  }

  /**
   * Synthesizes a rich, resonant Tibetan Singing Bowl / Gong
   * Uses additive synthesis with harmonically related partials and subtle frequency beating.
   */
  playBowlChime(fundamentalFreq = 216, duration = 6.0) {
    this.init();
    if (!this.audioCtx || this.isMuted) return;

    const ctx = this.audioCtx;
    const now = ctx.currentTime;

    // Harmonic partial ratios and decay rates characteristic of a bronze singing bowl
    const partials = [
      { ratio: 1.0, gain: 0.6, decay: duration },
      { ratio: 2.76, gain: 0.35, decay: duration * 0.75 },
      { ratio: 4.82, gain: 0.2, decay: duration * 0.55 },
      { ratio: 6.28, gain: 0.1, decay: duration * 0.4 },
      { ratio: 0.995, gain: 0.25, decay: duration * 0.85 } // Beating detune
    ];

    const strikeNoise = ctx.createBufferSource();
    const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 0.08, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < noiseBuffer.length; i++) {
      output[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.015));
    }
    strikeNoise.buffer = noiseBuffer;

    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'bandpass';
    noiseFilter.frequency.value = fundamentalFreq * 2;
    noiseFilter.Q.value = 3;

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.2, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    strikeNoise.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(this.masterGain);
    strikeNoise.start(now);

    // Oscillators for resonant singing bowl body
    partials.forEach(p => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(fundamentalFreq * p.ratio, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(p.gain, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);

      osc.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now);
      osc.stop(now + p.decay + 0.1);
    });
  }

  playIntervalBell() {
    this.playBowlChime(324, 4.0); // Higher chime for intervals
  }

  playCompletionGong() {
    this.playBowlChime(144, 8.0); // Deep resonant gong
  }

  /**
   * Starts continuous ambient soundscapes
   * Types: 'alpha' (10Hz focus), 'theta' (6Hz deep meditation), 'rain' (gentle pink noise rain)
   */
  startAmbient(type = 'alpha', volume = 0.3) {
    this.init();
    if (!this.audioCtx) return;

    this.stopAmbient();
    if (type === 'off' || this.isMuted) {
      this.currentAmbientType = type;
      return;
    }

    const ctx = this.audioCtx;
    const now = ctx.currentTime;
    this.currentAmbientType = type;
    this.ambientVolume = volume;

    this.ambientGain = ctx.createGain();
    this.ambientGain.gain.setValueAtTime(0.001, now);
    this.ambientGain.gain.linearRampToValueAtTime(Math.min(0.8, volume), now + 0.3);
    this.ambientGain.connect(this.masterGain);

    if (type === 'alpha' || type === 'theta') {
      const beatFreq = type === 'alpha' ? 10 : 6; // 10Hz Alpha or 6Hz Theta
      const carrierFreq = type === 'alpha' ? 136.1 : 108.0; // 136.1Hz OM frequency or 108Hz tone

      // Left ear / Right ear frequency detuning for binaural immersion
      const merger = ctx.createChannelMerger(2);

      const oscLeft = ctx.createOscillator();
      oscLeft.type = 'sine';
      oscLeft.frequency.setValueAtTime(carrierFreq - beatFreq / 2, now);

      const oscRight = ctx.createOscillator();
      oscRight.type = 'sine';
      oscRight.frequency.setValueAtTime(carrierFreq + beatFreq / 2, now);

      const subOsc = ctx.createOscillator();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(carrierFreq * 0.5, now);
      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(0.2, now);
      subOsc.connect(subGain);
      subGain.connect(this.ambientGain);

      oscLeft.connect(merger, 0, 0);
      oscRight.connect(merger, 0, 1);
      merger.connect(this.ambientGain);

      oscLeft.start(now);
      oscRight.start(now);
      subOsc.start(now);

      this.ambientSource = {
        stop: (stopTime) => {
          try {
            oscLeft.stop(stopTime);
            oscRight.stop(stopTime);
            subOsc.stop(stopTime);
          } catch(e) {}
        }
      };
    } else if (type === 'rain') {
      // Pink noise synthesis for organic rain acoustics
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;

      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
        b6 = white * 0.115926;
      }

      const whiteNoise = ctx.createBufferSource();
      whiteNoise.buffer = noiseBuffer;
      whiteNoise.loop = true;

      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'lowpass';
      rainFilter.frequency.setValueAtTime(1200, now);

      whiteNoise.connect(rainFilter);
      rainFilter.connect(this.ambientGain);
      whiteNoise.start(now);

      this.ambientSource = whiteNoise;
    }
  }

  pauseAmbient() {
    this.stopAmbientNodes();
  }

  stopAmbient() {
    this.stopAmbientNodes();
    this.currentAmbientType = 'off';
  }

  stopAmbientNodes() {
    if (this.ambientGain && this.audioCtx) {
      const now = this.audioCtx.currentTime;
      try {
        this.ambientGain.gain.setValueAtTime(this.ambientGain.gain.value, now);
        this.ambientGain.gain.linearRampToValueAtTime(0.0001, now + 0.15);
      } catch (e) {}
      
      if (this.ambientSource) {
        try {
          this.ambientSource.stop(now + 0.2);
        } catch (e) {}
        this.ambientSource = null;
      }
      this.ambientGain = null;
    }
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.isMuted) {
      this.stopAmbientNodes();
      if (this.masterGain && this.audioCtx) {
        this.masterGain.gain.setValueAtTime(0, this.audioCtx.currentTime);
      }
    } else {
      if (this.masterGain && this.audioCtx) {
        this.masterGain.gain.setValueAtTime(0.7, this.audioCtx.currentTime);
      }
    }
    return this.isMuted;
  }
}
