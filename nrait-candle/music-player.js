// Native file playback. Supply a local MP3/OGG path in CONFIG.music.src.
// The physical needle can move without an audio file; 'playing' means real audio.
const clamp = value => Math.max(0, Math.min(1, Number(value) || 0));

export class VinylMusic {
  constructor({src = '', volume = 0.22, startAt = 0, onIntent = () => {}, onState = () => {}, onError = () => {}} = {}) {
    this.src = typeof src === 'string' ? src.trim() : '';
    this.volume = clamp(volume);
    this.startAt = Number.isFinite(Number(startAt)) ? Math.max(0, Number(startAt)) : 0;
    this.initialSeekDone = this.startAt === 0;
    this.loopStart = 0;
    this.onIntent = onIntent;
    this.onState = onState;
    this.onError = onError;
    this.audio = null;
    this.requested = false;
    this.playRequested = false;
    this.playing = false;
    this.disposed = false;
    this.listeners = [];
    this.startTimer = 0;
    this.attempt = 0;
    this.visibility = () => { if (document.hidden) this.pause(); };
    document.addEventListener('visibilitychange', this.visibility);
  }
  _notify(playing, phase) {
    this.playing = !!playing;
    this.onState(this.playing, phase);
  }
  _intent(down) {
    if (this.requested === down) return;
    this.requested = down;
    this.onIntent(down);
  }
  _clearWatchdog() {
    clearTimeout(this.startTimer);
    this.startTimer = 0;
  }
  _watchStart() {
    if (this.startTimer || this.disposed || !this.playRequested) return;
    this.startTimer = setTimeout(() => {
      this.startTimer = 0;
      if (!this.disposed && this.playRequested && !this.playing) {
        this.playRequested = false;
        this.attempt++;
        this.audio?.pause();
        this._notify(false, 'stalled');
        this.onError(new Error('Music file did not start within 20 seconds'));
      }
    }, 20000);
  }
  _seekInitial(audio) {
    if (this.initialSeekDone) return true;
    if (audio.readyState < 1 || !Number.isFinite(audio.duration)) return false;
    // Bound an edited offset to the actual file and leave a playable tail.
    const target = Math.min(this.startAt, Math.max(0, audio.duration - .5));
    try {
      audio.currentTime = target;
      this.loopStart = target;
      this.initialSeekDone = true;
      audio.muted = false;
      return true;
    } catch { return false; }
  }
  _ensureAudio() {
    if (this.audio) return this.audio;
    const audio = new Audio();
    audio.id = 'gramophone-audio';
    audio.hidden = true;
    audio.setAttribute('aria-hidden', 'true');
    audio.preload = 'none';
    audio.autoplay = false;
    audio.controls = false;
    // Native looping is ideal at zero. With an intro offset, ended restarts at
    // that same cue point so the skipped introduction never returns on a loop.
    audio.loop = this.startAt === 0;
    audio.muted = !this.initialSeekDone;
    audio.volume = this.volume;
    const listen = (type, handler) => {
      audio.addEventListener(type, handler);
      this.listeners.push([type, handler]);
    };
    listen('loadedmetadata', () => this._seekInitial(audio));
    listen('canplay', () => this._seekInitial(audio));
    listen('playing', () => {
      if (this.disposed || !this.playRequested || document.hidden) { audio.pause(); return; }
      if (!this._seekInitial(audio)) return;
      this._clearWatchdog();
      this._notify(true, 'playing');
    });
    listen('waiting', () => {
      if (this.disposed || !this.playRequested) return;
      this._notify(false, 'buffering');
      this._watchStart();
    });
    listen('pause', () => {
      if (this.disposed || (this.requested && !this.playRequested)) return;
      this._notify(false, this.requested ? 'stopped' : 'paused');
    });
    listen('ended', () => {
      if (this.disposed) return;
      if (!audio.loop && this.requested && this.playRequested && !document.hidden) {
        audio.currentTime = this.loopStart;
        // This is continuation of already user-started playback, never autoplay
        // on page load or after the user has raised the needle.
        void this.play();
      } else this._notify(false, 'ended');
    });
    listen('error', () => {
      if (this.disposed) return;
      this.playRequested = false;
      this.attempt++;
      this._clearWatchdog();
      this._notify(false, 'error');
      this.onError(new Error(`Music file could not be loaded (${audio.error?.code || 'unknown'})`));
    });
    // Never set an empty src: browsers could otherwise request the page itself.
    audio.src = this.src;
    // A native, hidden media element: no external player, artwork or controls.
    document.body.append(audio);
    this.audio = audio;
    return audio;
  }
  async play() {
    if (this.disposed) return false;
    this._intent(true);
    if (!this.src) {
      this._notify(false, 'empty');
      return false;
    }
    this.playRequested = true;
    const attempt = ++this.attempt;
    let audio;
    try {
      audio = this._ensureAudio();
      audio.volume = this.volume;
      this._seekInitial(audio);
      this._notify(false, 'starting');
      this._watchStart();
      // Called directly by the needle gesture; no autoplay or remote widget.
      await audio.play();
      if (this.disposed || attempt !== this.attempt || !this.requested) return false;
      return true; // The 'playing' event alone confirms actual playback.
    } catch (error) {
      if (this.disposed || attempt !== this.attempt || !this.requested) return false;
      this.playRequested = false;
      this._clearWatchdog();
      this._notify(false, error.name === 'NotAllowedError' ? 'blocked' : 'error');
      this.onError(error);
      return false;
    }
  }
  async toggle() {
    if (this.requested) { this.pause(); return false; }
    return this.play();
  }
  pause() {
    if (this.disposed) return;
    this.attempt++;
    this.playRequested = false;
    this._clearWatchdog();
    this._intent(false);
    this.audio?.pause();
    this._notify(false, 'paused');
  }
  setVolume(value) {
    this.volume = clamp(value);
    if (this.audio) this.audio.volume = this.volume;
    return this.volume;
  }
  dispose() {
    if (this.disposed) return;
    this.pause();
    this.disposed = true;
    document.removeEventListener('visibilitychange', this.visibility);
    if (this.audio) {
      for (const [type, handler] of this.listeners) this.audio.removeEventListener(type, handler);
      this.audio.removeAttribute('src');
      this.audio.load();
      this.audio.remove();
    }
    this.listeners = [];
    this.audio = null;
  }
}
