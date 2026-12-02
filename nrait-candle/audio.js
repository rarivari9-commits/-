/**
 * Local Foley and Inscryption samples with a restrained procedural fallback.
 * Sources and edits: docs/SOUND-03.md and docs/BOOK-09.md. The ordinary candle is nearly silent; it is
 * deliberately not a wood-wick candle or fireplace recording.
 * No network request or audio
 * context is created until unlock() is called from a user gesture.
 *
 * Optional replacement files:
 * new AtmosphereAudio({ ambience: 'sounds/room.ogg', fly: 'sounds/card.ogg',
 *   candle: '', ignite: '', extinguish: '', impact: '', paper: '',
 *   caseOpen: '', caseClose: '', albumOpen: '', albumClose: '',
 *   lightTouch: '', volume: 0.7 });
 * Blank URLs use bundled recordings where available. Set recordings: false
 * for an entirely procedural version. Files load after unlock; procedural
 * sounds remain the fallback while loading
 * and if a file fails. Host replacement files locally or enable audio CORS.
 */
export class AtmosphereAudio {
  constructor(options = {}) {
    this.options = { ...options };
    const recordings = {
      ignite: 'flint-strike.mp3', extinguish: 'candle-snuff.mp3',
      caseOpen: 'case-open.mp3', caseClose: 'case-close.mp3',
      paper: 'paper-unfold.mp3', albumOpen: 'paper-unfold.mp3',
      albumClose: 'paper-touch.mp3', lightTouch: 'paper-touch.mp3',
    };
    if (options.recordings !== false) {
      for (const [key, filename] of Object.entries(recordings)) {
        if (typeof options[key] !== 'string' || !options[key].trim()) {
          this.options[key] = new URL(`./assets/audio/${filename}`, import.meta.url).href;
        }
      }
    }
    this.context = null;
    this.master = null;
    this.muted = false;
    this.disposed = false;
    this.candleBurning = true;
    this.buffers = new Map();
    this.loading = new Map();
    this.pendingWaits = new Set();
    this.voices = new Set();
    this.requests = new AbortController();
    this.crackleTimer = null;
    this.burn = null;
    this.lastHover = -Infinity;
    this.lastIgnite = -Infinity;
    this.volume = Math.max(0, Math.min(1, options.volume ?? 0.7));
  }

  async unlock() {
    if (this.disposed) return false;
    const AudioContext = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AudioContext) return false;
    try {
      if (!this.context) {
        this.context = new AudioContext();
        this.master = this.context.createGain();
        this.master.gain.value = this.muted ? 0 : this.volume;
        this.master.connect(this.context.destination);
        this.noiseBuffer = this.context.createBuffer(1, this.context.sampleRate * 2, this.context.sampleRate);
        const noise = this.noiseBuffer.getChannelData(0);
        let previous = 0;
        for (let i = 0; i < noise.length; i++) {
          previous = (previous + (Math.random() * 2 - 1) * 0.12) / 1.12;
          noise[i] = previous * 2.5;
        }
        // Both init and resume occur in the call started by the user gesture.
        this._startRoom();
        if (this.candleBurning) this._startBurn();
        this._loadReplacements();
      }
      if (this.context.state === 'suspended') await this.context.resume();
      return this.context.state === 'running';
    } catch {
      // A blocked audio context never blocks the visual experience.
      return false;
    }
  }

  /** Optional bounded first-gesture wait; never creates/unlocks a context. */
  readyFor(key, timeout = 350) {
    if (!this._ready()) return Promise.resolve(false);
    if (this.buffers.has(key)) return Promise.resolve(true);
    const loading = this.loading.get(key);
    if (!loading) return Promise.resolve(false);
    const duration = Number.isFinite(timeout) ? Math.max(0, Math.min(2000, timeout)) : 350;
    return new Promise(resolve => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this.pendingWaits.delete(finish);
        resolve(Boolean(this._ready() && this.buffers.has(key)));
      };
      const timer = setTimeout(finish, duration);
      this.pendingWaits.add(finish);
      loading.then(finish, finish);
    });
  }

  setMuted(value) {
    this.muted = Boolean(value);
    if (this.master && this.context?.state !== 'closed') {
      const now = this.context.currentTime;
      this.master.gain.cancelScheduledValues(now);
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, now, 0.035);
    }
    return this.muted;
  }

  /** Safe before unlock: stores state, but never unlocks audio by itself. */
  setCandleBurning(value) {
    this.candleBurning = Boolean(value);
    if (this.candleBurning) {
      if (this._ready()) this._startBurn();
    } else {
      clearTimeout(this.crackleTimer);
      this.crackleTimer = null;
      this._stopBurn();
    }
    return this.candleBurning;
  }

  _ready() {
    return !this.disposed && this.context && this.master && this.context.state !== 'closed';
  }

  _track(source, nodes) {
    const voice = { source, nodes };
    this.voices.add(voice);
    source.onended = () => {
      nodes.forEach(node => { try { node.disconnect(); } catch {} });
      this.voices.delete(voice);
    };
    return voice;
  }

  _startRoom(buffer = null) {
    if (!this._ready()) return;
    if (this.roomVoice) {
      try { this.roomVoice.source.stop(); } catch {}
    }
    // Silence is the default room tone. A broad noise bed was masking the
    // close Foley and misleadingly making the candle sound like a fireplace.
    if (!buffer) return;
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    source.buffer = buffer;
    source.loop = true;
    filter.type = 'lowpass';
    filter.frequency.value = 9000;
    gain.gain.value = 0.055;
    source.connect(filter).connect(gain).connect(this.master);
    this.roomVoice = this._track(source, [source, filter, gain]);
    source.start();
  }

  _startBurn() {
    if (!this._ready() || !this.candleBurning || this.burn) return;
    const ctx = this.context;
    const bus = ctx.createGain();
    const now = ctx.currentTime;
    bus.gain.setValueAtTime(0, now);
    bus.gain.linearRampToValueAtTime(1, now + 0.3);
    bus.connect(this.master);
    const burn = { bus, sources: [], filters: [], custom: this.buffers.has('candle') };
    this.burn = burn;

    // Barely perceptible close-mic wick texture. The sole band is around
    // 1000–1800 Hz, approximately 33 dB below the old 0.28-gain flame layer.
    // No low-frequency roar and no recurring crackle or pop transients.
    const layers = burn.custom
      ? [{ frequency: 7000, highpass: 120, gain: 0.025, custom: true }]
      : [{ frequency: 1800, highpass: 1000, gain: 0.006 }];
    layers.forEach((layer, index) => {
      const source = ctx.createBufferSource();
      const lowpass = ctx.createBiquadFilter();
      const highpass = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      const stereo = ctx.createStereoPanner();
      source.buffer = layer.custom ? this.buffers.get('candle') : this.noiseBuffer;
      source.loop = true;
      lowpass.type = 'lowpass';
      lowpass.frequency.value = layer.frequency;
      lowpass.Q.value = 0.5;
      highpass.type = 'highpass';
      highpass.frequency.value = layer.highpass;
      highpass.Q.value = 0.5;
      gain.gain.value = layer.gain;
      stereo.pan.value = 0;
      source.connect(highpass).connect(lowpass).connect(gain).connect(stereo).connect(bus);
      // The bus belongs to the first source. Both layers end after the same
      // fade, so source cleanup also releases that shared output node.
      this._track(source, [source, highpass, lowpass, gain, stereo, ...(index === 0 ? [bus] : [])]);
      burn.sources.push(source);
      burn.filters.push(lowpass);
      source.start(now, layer.custom ? 0 : index * 0.71);
    });
  }

  _stopBurn() {
    const burn = this.burn;
    this.burn = null;
    if (!burn || !this._ready()) return;
    const now = this.context.currentTime;
    burn.bus.gain.cancelScheduledValues(now);
    burn.bus.gain.setTargetAtTime(0, now, 0.045);
    burn.sources.forEach(source => {
      try { source.stop(now + 0.28); } catch {}
    });
  }

  _loadReplacements() {
    for (const key of ['ambience', 'candle', 'ignite', 'extinguish', 'fly', 'impact',
      'paper', 'caseOpen', 'caseClose', 'albumOpen', 'albumClose', 'lightTouch',
      'bookOpen', 'bookClose', 'page', 'archive', 'cardLaugh']) {
      const url = this.options[key];
      if (typeof url !== 'string' || !url.trim()) continue;
      // Loads are independent and do not delay either playback or the scene.
      const loading = (async () => {
        try {
          const response = await fetch(url, { signal: this.requests.signal });
          if (!response.ok) return;
          const bytes = await response.arrayBuffer();
          if (!this._ready()) return;
          const buffer = await this.context.decodeAudioData(bytes);
          if (!this._ready()) return;
          this.buffers.set(key, buffer);
          if (key === 'ambience') this._startRoom(buffer);
          if (key === 'candle' && this.candleBurning) {
            this._stopBurn();
            this._startBurn();
          }
        } catch { /* Keep the procedural fallback. */ }
      })();
      this.loading.set(key, loading);
    }
  }

  _custom(key, volume = 0.45) {
    const buffer = this.buffers.get(key);
    if (!buffer || !this._ready()) return false;
    const source = this.context.createBufferSource();
    const gain = this.context.createGain();
    source.buffer = buffer;
    gain.gain.value = volume;
    source.connect(gain).connect(this.master);
    this._track(source, [source, gain]);
    source.start();
    return true;
  }

  _noise({ duration = 0.2, delay = 0, gain = 0.1, frequency = 1200,
    endFrequency = frequency, q = 0.8, type = 'bandpass', pan = 0,
    endPan = pan, attack = 0.01 } = {}) {
    if (!this._ready()) return;
    const ctx = this.context;
    const time = ctx.currentTime + delay;
    const source = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const envelope = ctx.createGain();
    const stereo = ctx.createStereoPanner();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(frequency, time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), time + duration);
    stereo.pan.setValueAtTime(pan, time);
    stereo.pan.linearRampToValueAtTime(endPan, time + duration);
    envelope.gain.setValueAtTime(0.0001, time);
    envelope.gain.exponentialRampToValueAtTime(Math.max(0.0001, gain), time + Math.min(attack, duration * 0.4));
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    source.connect(filter).connect(envelope).connect(stereo).connect(this.master);
    this._track(source, [source, filter, envelope, stereo]);
    source.start(time, Math.random());
    source.stop(time + duration + 0.02);
  }

  _tone(frequency, endFrequency, duration, volume, delay = 0) {
    if (!this._ready()) return;
    const time = this.context.currentTime + delay;
    const source = this.context.createOscillator();
    const gain = this.context.createGain();
    source.type = 'sine';
    source.frequency.setValueAtTime(frequency, time);
    source.frequency.exponentialRampToValueAtTime(endFrequency, time + duration);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(volume, time + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    source.connect(gain).connect(this.master);
    this._track(source, [source, gain]);
    source.start(time);
    source.stop(time + duration + 0.02);
  }

  /** One dry flint scrape and tiny ignition breath, without a gas-torch roar. */
  ignite() {
    if (!this._ready()) return;
    const now = this.context.currentTime;
    if (now - this.lastIgnite < 0.3) return;
    this.lastIgnite = now;
    this.setCandleBurning(true);
    if (this._custom('ignite', 0.28)) return;
    this._noise({ duration: 0.075, gain: 0.19, frequency: 4700,
      endFrequency: 2100, q: 0.7, attack: 0.003 });
    this._noise({ duration: 0.018, delay: 0.025, gain: 0.08,
      frequency: 6900, endFrequency: 3900, q: 1.4, attack: 0.001 });
    this._tone(1950, 1450, 0.025, 0.012, 0.005);
    this._noise({ duration: 0.17, delay: 0.095, gain: 0.055,
      frequency: 1400, endFrequency: 650, q: 0.55, attack: 0.045 });
  }

  extinguish() {
    this.setCandleBurning(false);
    if (this._custom('extinguish', 0.22)) return;
    this._noise({ duration: 0.24, gain: 0.13, frequency: 1250, endFrequency: 420, q: 0.5, attack: 0.035 });
    this._noise({ duration: 0.1, delay: 0.045, gain: 0.023, frequency: 2800, endFrequency: 1400, attack: 0.02 });
  }

  fly() {
    if (this._custom('fly', 0.36)) return;
    this._noise({ duration: 0.64, gain: 0.3, frequency: 750, endFrequency: 2700,
      q: 0.45, pan: 0.85, endPan: -0.75, attack: 0.17 });
    this._noise({ duration: 0.18, delay: 0.2, gain: 0.07, frequency: 3600,
      endFrequency: 1600, q: 0.55, pan: 0.6, endPan: -0.6, attack: 0.025 });
  }

  impact() {
    if (this._custom('impact', 0.44)) return;
    this._tone(210, 110, 0.13, 0.19);
    this._tone(520, 330, 0.055, 0.04);
    this._noise({ duration: 0.07, gain: 0.31, frequency: 1650, endFrequency: 520, q: 0.9, attack: 0.002 });
    this._noise({ duration: 0.14, delay: 0.012, gain: 0.09, frequency: 3800, endFrequency: 1500, attack: 0.003 });
    // The card's brief flutter after its corner catches the wood.
    this._noise({ duration: 0.07, delay: 0.13, gain: 0.065, frequency: 2200, attack: 0.002 });
    this._noise({ duration: 0.06, delay: 0.22, gain: 0.025, frequency: 1800, attack: 0.002 });
  }

  paper(open = true) {
    if (this._custom('paper', 0.65)) return;
    // A thick sheet releases in uneven folds, rather than one long air hiss.
    const folds = open ? [0, 0.11, 0.28, 0.43] : [0, 0.09, 0.22];
    folds.forEach((delay, i) => {
      this._noise({ duration: i === 1 ? 0.18 : 0.105, delay, gain: i === 1 ? 0.13 : 0.08,
        frequency: 1300 + i * 430, endFrequency: 850 + i * 180,
        q: 0.8, pan: 0.12, attack: 0.013 });
      this._noise({ duration: 0.025, delay: delay + 0.025, gain: 0.033,
        frequency: 4200, q: 1.2, attack: 0.003, pan: 0.12 });
    });
  }

  /** Bound photo folio: a short cover flex followed by two separated leaves. */
  album(open = true) {
    if (this._custom(open ? 'albumOpen' : 'albumClose', 0.28)) return;
    this._noise({ duration: open ? 0.22 : 0.18, gain: 0.09,
      frequency: open ? 630 : 980, endFrequency: open ? 1100 : 450,
      q: 1.6, attack: 0.02, pan: 0.15 });
    for (let i = 0; i < (open ? 2 : 1); i++) {
      this._noise({ duration: 0.12, delay: 0.12 + i * 0.13, gain: 0.08,
        frequency: 2200 + i * 450, endFrequency: 1200, q: 0.8,
        attack: 0.015, pan: 0.15 });
    }
    if (!open) this._tone(230, 140, 0.07, 0.04, 0.19);
  }

  /** Optional tactile cue for lifting a photograph or touching stiff paper. */
  lightTouch() {
    if (this._custom('lightTouch', 0.32)) return;
    this._noise({ duration: 0.07, gain: 0.026, frequency: 2300,
      endFrequency: 1250, q: 0.7, attack: 0.012, pan: 0.12 });
  }

  /** Rulebook Foley shares the existing audio bus; it never touches music. */
  book(action = 'page') {
    if (!this._ready()) return;
    const now = this.context.currentTime;
    if (action === 'cardLaugh') {
      if (now - (this.lastLaugh ?? -Infinity) < (this.buffers.get(action)?.duration ?? 3.4)) return;
      this.lastLaugh = now;
    }
    const levels = {bookOpen: .30, bookClose: .55, page: .65, archive: .65, cardLaugh: .30};
    if (this._custom(action, levels[action] ?? .24)) return;
    if (action === 'cardLaugh') this.lightTouch();
    else this.paper(action !== 'bookClose');
  }

  /** Small leather-covered wooden pen case: latch, hinge and soft lid contact. */
  caseToggle(open) {
    if (this._custom(open ? 'caseOpen' : 'caseClose', 0.3)) return;
    if (open) {
      // Fingernail releases the small latch before the lid moves.
      this._noise({ duration: 0.045, gain: 0.15, frequency: 2400,
        endFrequency: 1000, attack: 0.002, pan: 0.22 });
      this._tone(305, 205, 0.055, 0.035);
      this._noise({ duration: 0.39, delay: 0.055, gain: 0.1, frequency: 480,
        endFrequency: 215, q: 2.2, attack: 0.045, pan: 0.2 });
      this._noise({ duration: 0.26, delay: 0.08, gain: 0.045, frequency: 1700,
        endFrequency: 700, q: 0.9, attack: 0.04, pan: 0.2 });
      this._noise({ duration: 0.055, delay: 0.43, gain: 0.045,
        frequency: 850, endFrequency: 450, attack: 0.005, pan: 0.2 });
    } else {
      this._noise({ duration: 0.32, gain: 0.09, frequency: 210,
        endFrequency: 510, q: 2, attack: 0.04, pan: 0.2 });
      this._noise({ duration: 0.23, delay: 0.04, gain: 0.045, frequency: 950,
        endFrequency: 1600, q: 0.9, attack: 0.04, pan: 0.2 });
      // Leather softens the low wooden contact; the latch follows a beat later.
      this._tone(180, 110, 0.09, 0.085, 0.33);
      this._noise({ duration: 0.07, delay: 0.33, gain: 0.17,
        frequency: 1050, endFrequency: 430, attack: 0.003, pan: 0.2 });
      this._noise({ duration: 0.035, delay: 0.42, gain: 0.1,
        frequency: 2650, endFrequency: 1500, attack: 0.002, pan: 0.2 });
    }
  }

  needle(down = true) {
    if (!this._ready()) return;
    // A second gesture cancels the previous arm's delayed contact: lifting the
    // needle quickly must not leave a phantom stylus drop half a second later.
    for (const voice of this.needleVoices || []) {
      try { voice.source.stop(this.context.currentTime); } catch {}
    }
    const previous = new Set(this.voices);
    const pan = -.32;
    if (down) {
      // Fingertip releases the brass lift, then the damped arm crosses its pivot.
      this._noise({duration:.026,gain:.075,frequency:2700,endFrequency:1500,q:.7,attack:.001,pan});
      this._noise({duration:.26,delay:.045,gain:.025,frequency:560,endFrequency:380,q:1.3,attack:.035,pan});
      this._noise({duration:.17,delay:.10,gain:.018,frequency:1750,endFrequency:1000,q:.6,attack:.025,pan});
      // Quiet low contact through the wooden cabinet, then brief groove noise.
      // Timing follows the visible arm settling instead of sounding on the click.
      this._tone(190,145,.045,.018,.42);
      this._noise({duration:.032,delay:.42,gain:.065,frequency:3300,endFrequency:1700,q:.55,attack:.001,pan});
      this._noise({duration:.23,delay:.445,gain:.018,frequency:2100,endFrequency:1250,q:.45,attack:.018,pan});
      this._noise({duration:.012,delay:.54,gain:.020,frequency:4300,endFrequency:2600,q:.5,attack:.001,pan});
    } else {
      // A clean lift off the groove, a small hinge movement and the padded rest.
      this._noise({duration:.048,gain:.040,frequency:2400,endFrequency:1050,q:.6,attack:.003,pan});
      this._noise({duration:.25,delay:.025,gain:.023,frequency:390,endFrequency:650,q:1.25,attack:.035,pan});
      this._noise({duration:.032,delay:.36,gain:.060,frequency:1800,endFrequency:780,q:.7,attack:.002,pan});
      this._tone(155,110,.052,.013,.36);
    }
    this.needleVoices = new Set([...this.voices].filter(voice => !previous.has(voice)));
  }

  volumeTouch() {
    if (!this._ready() || this.context.currentTime - (this._lastVolumeTouch ?? -Infinity) < .065) return;
    this._lastVolumeTouch = this.context.currentTime;
    // Soft leather/metal sliding friction, no beeps or repeated hard detents.
    this._noise({duration:.095,gain:.019,frequency:1050,endFrequency:620,q:.55,attack:.012,pan:-.32});
    this._noise({duration:.055,gain:.009,frequency:290,endFrequency:210,q:.8,attack:.012,pan:-.32});
  }

  hover() {
    if (!this._ready()) return;
    const now = this.context.currentTime;
    if (now - this.lastHover < 0.5) return;
    this.lastHover = now;
    this._noise({ duration: 0.05, gain: 0.012, frequency: 2600, endFrequency: 1800, attack: 0.012 });
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const finish of this.pendingWaits) finish();
    this.pendingWaits.clear();
    clearTimeout(this.crackleTimer);
    this.crackleTimer = null;
    this.burn = null;
    this.requests.abort();
    for (const voice of this.voices) {
      try { voice.source.stop(); } catch {}
      voice.nodes.forEach(node => { try { node.disconnect(); } catch {} });
    }
    this.voices.clear();
    this.buffers.clear();
    this.loading.clear();
    if (this.context && this.context.state !== 'closed') this.context.close().catch(() => {});
    this.context = null;
    this.master = null;
  }
}
