class HorrorSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneOsc1: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;
  private droneOsc3: OscillatorNode | null = null;
  private droneLfo: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;
  private whisperSource: AudioBufferSourceNode | null = null;
  private whisperGain: GainNode | null = null;
  private whisperFilter: BiquadFilterNode | null = null;
  private muted = false;
  private lastHeartbeat = 0;
  private lastStep = 0;
  private lastFlickerClick = 0;
  private lastAmbientStinger = 0;
  private lastChasePulse = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.5;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.5, this.ctx.currentTime, 0.05);
    }
  }

  public unlockAudio() {
    this.ensureContext();
  }

  public startAmbience(isHaunted: boolean) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    if (this.droneOsc1) return;

    this.droneGain = ctx.createGain();
    this.droneGain.gain.value = isHaunted ? 0.16 : 0.055;
    this.droneGain.connect(this.masterGain);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = isHaunted ? 210 : 260;
    filter.Q.value = 3.5;
    filter.connect(this.droneGain);

    // Sub-bass dread rumble + dissonant minor-second horror drone
    this.droneOsc1 = ctx.createOscillator();
    this.droneOsc1.type = 'sawtooth';
    this.droneOsc1.frequency.value = isHaunted ? 36.7 : 55;

    this.droneOsc2 = ctx.createOscillator();
    this.droneOsc2.type = 'triangle';
    this.droneOsc2.frequency.value = isHaunted ? 38.9 : 82.4;

    this.droneOsc3 = ctx.createOscillator();
    this.droneOsc3.type = 'sine';
    this.droneOsc3.frequency.value = isHaunted ? 110.5 : 164.8;

    this.droneLfo = ctx.createOscillator();
    this.droneLfo.type = 'sine';
    this.droneLfo.frequency.value = 0.18;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 85;
    this.droneLfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    this.droneOsc1.connect(filter);
    this.droneOsc2.connect(filter);
    this.droneOsc3.connect(filter);
    this.droneOsc1.start();
    this.droneOsc2.start();
    this.droneOsc3.start();
    this.droneLfo.start();

    // Ghostly raspy breathing / wind whisper loop
    const bufLen = ctx.sampleRate * 2;
    const noiseBuf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufLen; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.04 * white) / 1.04;
      data[i] = lastOut * 3.2;
    }
    this.whisperSource = ctx.createBufferSource();
    this.whisperSource.buffer = noiseBuf;
    this.whisperSource.loop = true;

    this.whisperFilter = ctx.createBiquadFilter();
    this.whisperFilter.type = 'bandpass';
    this.whisperFilter.frequency.value = 620;
    this.whisperFilter.Q.value = 4.0;

    this.whisperGain = ctx.createGain();
    this.whisperGain.gain.value = 0.0;

    this.whisperSource.connect(this.whisperFilter);
    this.whisperFilter.connect(this.whisperGain);
    this.whisperGain.connect(this.masterGain);
    this.whisperSource.start();
  }

  public updateAmbienceTension(danger: number, isHaunted: boolean, isChasing = false) {
    if (!this.ctx || !this.droneGain || !this.droneOsc2) return;
    const now = this.ctx.currentTime;
    const chaseBoost = isChasing ? 0.16 : 0;
    const targetGain = this.muted ? 0 : (isHaunted ? 0.13 : 0.045) + danger * 0.22 + chaseBoost;
    this.droneGain.gain.setTargetAtTime(targetGain, now, 0.16);
    this.droneOsc2.frequency.setTargetAtTime((isHaunted ? 38.9 : 82.4) + danger * 24 + (isChasing ? 19 : 0), now, 0.2);

    // Modulate ghostly raspy breathing & terror hiss volume & pitch with danger
    if (this.whisperGain && this.whisperFilter) {
      const breath = 0.5 + 0.5 * Math.sin(now * (isChasing ? 9.5 : 2.2 + danger * 5.0));
      const whisperVol = this.muted ? 0 : isChasing ? 0.32 * (0.55 + 0.45 * breath) : danger > 0.15 ? danger * 0.26 * breath : 0.012;
      this.whisperGain.gain.setTargetAtTime(whisperVol, now, 0.06);
      this.whisperFilter.frequency.setTargetAtTime(480 + danger * 950 + (isChasing ? 520 : 0) + breath * 260, now, 0.06);
    }

    // Occasional creepy background horror stinger in haunted levels
    if (isHaunted && !this.muted && performance.now() - this.lastAmbientStinger > 11000) {
      this.lastAmbientStinger = performance.now();
      if (Math.random() < 0.55) {
        this.playEerieStinger();
      }
    }
  }

  public playEerieStinger() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const kind = Math.floor(Math.random() * 5);

    if (kind === 0) {
      // Distant haunted school bell / bowed metal resonance
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.3, now);
      osc.frequency.exponentialRampToValueAtTime(554.4, now + 2.2);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.085, now + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 2.4);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 2.45);
    } else if (kind === 1) {
      // Waterphone metallic scrape
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(790, now + 0.85);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 950;
      bp.Q.value = 9;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.08, now + 0.2);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.3);
      osc.connect(bp);
      bp.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.35);
    } else if (kind === 2) {
      // Creepy slow music-box two-note chime
      [659.25, 622.25].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.42);
        gain.gain.setValueAtTime(0.07, now + i * 0.42);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + i * 0.42 + 1.1);
        osc.connect(gain);
        gain.connect(this.masterGain!);
        osc.start(now + i * 0.42);
        osc.stop(now + i * 0.42 + 1.15);
      });
    } else if (kind === 3) {
      // Hollow female ghost breathy whisper / corridor sigh
      const bufLen = Math.floor(ctx.sampleRate * 1.4);
      const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) {
        ch[i] = (Math.random() * 2 - 1) * Math.sin((i / bufLen) * Math.PI);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1150, now);
      bp.frequency.exponentialRampToValueAtTime(520, now + 1.35);
      bp.Q.value = 7.5;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.35);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.38);
      src.connect(bp);
      bp.connect(gain);
      gain.connect(this.masterGain);
      src.start(now);
    } else {
      // Distant echoing metal locker slam down the hallway
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(135, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.25);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.48);
    }
  }

  public playChaseAlert() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // 1. Sub-bass shockwave drop
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(115, now);
    subOsc.frequency.exponentialRampToValueAtTime(26, now + 0.55);
    subGain.gain.setValueAtTime(0.48, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    subOsc.connect(subGain);
    subGain.connect(this.masterGain);
    subOsc.start(now);
    subOsc.stop(now + 0.62);

    // 2. Dissonant Psycho-style horror string cluster & screech
    [392, 415.3, 554.37, 783.99, 1108.73].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const bp = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'square';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * (idx % 2 === 0 ? 1.24 : 0.94), now + 0.34);
      bp.type = 'bandpass';
      bp.frequency.value = freq * 1.4;
      bp.Q.value = 2.8;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.95);
      osc.connect(bp);
      bp.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 1.0);
    });

    // 3. Spectral demon shriek noise tear
    const bufLen = Math.floor(ctx.sampleRate * 0.72);
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.42));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const nFilter = ctx.createBiquadFilter();
    nFilter.type = 'bandpass';
    nFilter.frequency.setValueAtTime(920, now);
    nFilter.frequency.exponentialRampToValueAtTime(1950, now + 0.32);
    nFilter.Q.value = 4.2;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.28, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    noise.connect(nFilter);
    nFilter.connect(nGain);
    nGain.connect(this.masterGain);
    noise.start(now);
  }

  public playChasePulse(intensity: number) {
    const nowMs = performance.now();
    const interval = Math.max(460, 880 - intensity * 380);
    if (nowMs - this.lastChasePulse < interval) return;
    this.lastChasePulse = nowMs;

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const vol = Math.min(1, Math.max(0.3, intensity));

    // Heavy stalking doom thump
    const bass = ctx.createOscillator();
    const bGain = ctx.createGain();
    bass.type = 'triangle';
    bass.frequency.setValueAtTime(84, now);
    bass.frequency.exponentialRampToValueAtTime(28, now + 0.24);
    bGain.gain.setValueAtTime(0.32 * vol, now);
    bGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    bass.connect(bGain);
    bGain.connect(this.masterGain);
    bass.start(now);
    bass.stop(now + 0.3);

    // Dissonant minor-second horror bow stab
    [196, 207.65, 622.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = i === 2 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * (i === 2 ? 1.09 : 0.98), now + 0.32);
      filter.type = 'bandpass';
      filter.frequency.value = freq * 1.5;
      filter.Q.value = 3.6;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime((i === 2 ? 0.065 : 0.085) * vol, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.42);
      osc.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 0.45);
    });
  }

  public stopAmbience() {
    try {
      this.droneOsc1?.stop();
      this.droneOsc2?.stop();
      this.droneOsc3?.stop();
      this.droneLfo?.stop();
      this.whisperSource?.stop();
    } catch {
      // ignore
    }
    this.droneOsc1 = null;
    this.droneOsc2 = null;
    this.droneOsc3 = null;
    this.droneLfo = null;
    this.droneGain = null;
    this.whisperSource = null;
    this.whisperGain = null;
    this.whisperFilter = null;
  }

  public playFlashlightClick() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.04);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  public playFootstep(running: boolean, crouching: boolean) {
    const nowMs = performance.now();
    const interval = crouching ? 650 : running ? 280 : 450;
    if (nowMs - this.lastStep < interval) return;
    this.lastStep = nowMs;

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const bufferSize = Math.floor(ctx.sampleRate * 0.075);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.3));
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = crouching ? 220 : running ? 500 : 340;

    const gain = ctx.createGain();
    gain.gain.value = crouching ? 0.06 : running ? 0.24 : 0.13;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);
  }

  public playHeartbeat(danger: number) {
    if (danger < 0.2) return;
    const nowMs = performance.now();
    const interval = Math.max(300, 1020 - danger * 700);
    if (nowMs - this.lastHeartbeat < interval) return;
    this.lastHeartbeat = nowMs;

    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    const thump = (offset: number, vol: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(72, now + offset);
      osc.frequency.exponentialRampToValueAtTime(28, now + offset + 0.15);
      gain.gain.setValueAtTime(vol * danger, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.17);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + offset);
      osc.stop(now + offset + 0.18);
    };
    thump(0, 0.5);
    thump(0.15, 0.32);
  }

  public playFlickerBuzz() {
    const nowMs = performance.now();
    if (nowMs - this.lastFlickerClick < 180) return;
    this.lastFlickerClick = nowMs;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120, now);
    gain.gain.setValueAtTime(0.055, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playPickup() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    [523.25, 659.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(0.14, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.25);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.26);
    });
  }

  public playDoorCreak() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.linearRampToValueAtTime(86, now + 0.4);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.44);
  }

  public playThunder() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 1.5);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.45));
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 155;
    const gain = ctx.createGain();
    gain.gain.value = 0.42;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
  }

  public playFacePunchImpact() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // 1. Sharp cinematic slap / face-impact crack transient
    const crackLen = Math.floor(ctx.sampleRate * 0.16);
    const crackBuf = ctx.createBuffer(1, crackLen, ctx.sampleRate);
    const ch = crackBuf.getChannelData(0);
    for (let i = 0; i < crackLen; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (crackLen * 0.18));
    }
    const crackSrc = ctx.createBufferSource();
    crackSrc.buffer = crackBuf;
    const crackFilter = ctx.createBiquadFilter();
    crackFilter.type = 'bandpass';
    crackFilter.frequency.setValueAtTime(2400, now);
    crackFilter.frequency.exponentialRampToValueAtTime(480, now + 0.12);
    crackFilter.Q.value = 1.6;
    const crackGain = ctx.createGain();
    crackGain.gain.setValueAtTime(0.65, now);
    crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    crackSrc.connect(crackFilter);
    crackFilter.connect(crackGain);
    crackGain.connect(this.masterGain);
    crackSrc.start(now);

    // 2. Heavy movie-style bone-thud punch bass impact
    const thudOsc = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thudOsc.type = 'triangle';
    thudOsc.frequency.setValueAtTime(195, now);
    thudOsc.frequency.exponentialRampToValueAtTime(32, now + 0.18);
    thudGain.gain.setValueAtTime(0.7, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    thudOsc.connect(thudGain);
    thudGain.connect(this.masterGain);
    thudOsc.start(now);
    thudOsc.stop(now + 0.24);
  }

  public playJumpscare(intensity = 1, withFacePunch = false) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const level = Math.max(0.4, Math.min(1.25, intensity));

    if (withFacePunch) {
      this.playFacePunchImpact();
    }

    // Presence boost so high-pitched shriek cuts sharply without clipping
    const shriekFilter = ctx.createBiquadFilter();
    shriekFilter.type = 'peaking';
    shriekFilter.frequency.value = 1950;
    shriekFilter.Q.value = 2.2;
    shriekFilter.gain.value = 6.5;
    shriekFilter.connect(this.masterGain);

    // High-pitched startling dissonant shriek cluster + razor harmonics
    const shriekVoices: Array<{ freq: number; type: OscillatorType; gain: number }> = [
      { freq: 740, type: 'sawtooth', gain: 0.16 },
      { freq: 1108.7, type: 'sawtooth', gain: 0.15 },
      { freq: 1567.9, type: 'square', gain: 0.11 },
      { freq: 2093, type: 'sawtooth', gain: 0.14 },
      { freq: 2793.8, type: 'square', gain: 0.09 },
    ];
    shriekVoices.forEach(({ freq, type, gain: voiceGain }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.44, now + 0.085);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.58, now + 0.88);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(voiceGain * level, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.94);
      osc.connect(gain);
      gain.connect(shriekFilter);
      osc.start(now);
      osc.stop(now + 0.96);
    });

    // Punchy sub-bass slam impact to startle on sudden trigger
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(145, now);
    subOsc.frequency.exponentialRampToValueAtTime(30, now + 0.25);
    subGain.gain.setValueAtTime(0.38 * level, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    subOsc.connect(subGain);
    subGain.connect(this.masterGain);
    subOsc.start(now);
    subOsc.stop(now + 0.3);

    // Harsh high-frequency static scream burst
    const bufLen = Math.floor(ctx.sampleRate * 0.68);
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.36));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1150;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.36 * level, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.masterGain);
    src.start(now);
  }

  public playGunshot() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // 1. High-energy gunshot blast noise burst
    const len = Math.floor(ctx.sampleRate * 0.34);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.2));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(3600, now);
    lp.frequency.exponentialRampToValueAtTime(420, now + 0.28);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.68, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    src.start(now);

    // 2. Heavy pistol punch thud
    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.14);
    og.gain.setValueAtTime(0.55, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playGunAssemble() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Crisp metallic slide rack + lock chime
    [
      { freq: 440, delay: 0, dur: 0.08, type: 'square' as OscillatorType, gain: 0.14 },
      { freq: 660, delay: 0.09, dur: 0.09, type: 'square' as OscillatorType, gain: 0.14 },
      { freq: 880, delay: 0.19, dur: 0.25, type: 'triangle' as OscillatorType, gain: 0.2 },
      { freq: 1318.5, delay: 0.24, dur: 0.32, type: 'sine' as OscillatorType, gain: 0.16 },
    ].forEach(({ freq, delay, dur, type, gain: v }) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + delay);
      g.gain.setValueAtTime(v, now + delay);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    });
  }

  public playGhostDeath() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Descending spectral banish wail
    [987.7, 659.25, 493.88].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.22, now + 0.95);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.98);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now);
      osc.stop(now + 1.02);
    });

    // Sub-bass vanish impact
    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(120, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + 0.55);
    sg.gain.setValueAtTime(0.45, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
    sub.connect(sg);
    sg.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.6);
  }
}

export const soundEngine = new HorrorSoundEngine();

export function playJumpscare(intensity = 1, withFacePunch = false): void {
  soundEngine.playJumpscare(intensity, withFacePunch);
}

export function playFacePunchImpact(): void {
  soundEngine.playFacePunchImpact();
}
