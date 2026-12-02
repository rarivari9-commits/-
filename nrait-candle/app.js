import { CONFIG } from './config.js';
import { AtmosphereAudio } from './audio.js';
import { createScene3D } from './scene3d.js';
import { initPhotoAlbum } from './photo-album.js';
import { VinylMusic } from './music-player.js';
import { NATURE } from './character-nature.js';
import { initRulebook } from './rulebook.js';
import { createJourneyProgress } from './journey-progress.js';

const $ = id => document.getElementById(id);
const panel = $('scroll-panel');
const flame = $('flame-button');
const card = $('card-button');
const penCase = $('case-button');
const ignition = $('ignite-button');
const needle = $('needle-button');
const volume = $('music-volume');
const lantern = $('lantern-button');
const windowCard = $('window-card-button');
const returnFlint = $('return-flint-button');
const bookButton = $('book-button');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sound = new AtmosphereAudio(CONFIG.audio);
const progress = createJourneyProgress();
const book = initRulebook({config: CONFIG, nature: NATURE, reducedMotion: reduced,
  progress: progress.value, onProgress: patch => progress.update(patch),
  onSound: name => sound.book(name),
  onClose: () => { world?.closeBook(); clearTimeout(focusTimer); focusTimer = setTimeout(() => bookButton.focus({preventScroll:true}), reduced ? 50 : 750); },
});
let world = null, open = false, igniting = false, revealTimer = 0, closeTimer = 0, focusTimer = 0;
let chapter = 'appearance';
const music = new VinylMusic({
  ...CONFIG.music,
  onIntent(down) {
    world?.setNeedleDown(down);
    needle.setAttribute('aria-pressed', String(down));
    needle.setAttribute('aria-label', down ? 'Поднять иглу проигрывателя' : 'Опустить иглу проигрывателя');
    sound.needle(down);
  },
  onState(playing, phase) {
    document.body.dataset.music = phase;
    world?.setMusicPlaying(playing);
  },
});
function setMusicVolume(value) {
  const next = Math.max(0, Math.min(1, Number(value)));
  volume.value = String(Math.round(next * 100));
  music.setVolume(next);
  world?.setMusicVolume(next);
}
volume.value = String(Math.round(CONFIG.music.volume * 100));
const names = {
  'character-name': CONFIG.character.name,
  'character-alias': CONFIG.character.fullName,
  'character-people': CONFIG.character.people,
  'character-gender': CONFIG.character.gender,
  'character-age': CONFIG.character.age,
  'character-apparent-age': CONFIG.character.apparentAge,
};
for (const [id, text] of Object.entries(names)) if ($(id)) $(id).textContent = text;
for (const [key, text] of Object.entries(NATURE)) $('nature-' + key).textContent = text;
const album = initPhotoAlbum({images: CONFIG.images.gallery, onToggle: expanded => sound.album(expanded)});
$('fallback-card').querySelector('img').src = CONFIG.images.card;

// Browsers allow sound after an intentional gesture. The case can be explored
// before extinguishing the candle, so its burning sound stays audible then.
const unlockAudio = () => { void sound.unlock(); };
addEventListener('pointerdown', unlockAudio, {capture: true});
addEventListener('keydown', unlockAudio, {capture: true});

function stage(value) {
  document.body.dataset.stage = value;
  $('scene').setAttribute('aria-label', value === 'dark' ? 'Огниво в темноте. Зажгите свечу.' : value === 'lit' ? 'Свеча, книга, футляр с пером и граммофон на столе. Слева вдали горит фонарь.' : ['rest','impact'].includes(value) ? 'Карта Нрайт одним краем врезалась в дерево. Пламя фонаря можно погасить, чтобы пройти к окну.' : value === 'window' ? 'Туманное окно. Вдали одинокий фонарь. На подоконнике карта Нрайт и огниво.' : 'Камера следует за историей.');
  const showCandleHint = value === 'lit' && !progress.value.bookUnlocked;
  $('hint').textContent = value === 'dark' ? 'Зажгите свечу' : showCandleHint ? 'затушите' : '';
  $('hint').style.opacity = value === 'dark' || showCandleHint ? '1' : '0';
  $('hint-detail').textContent = '';
  if (value === 'dark') sound.setCandleBurning(false);
  if (value === 'lit') sound.setCandleBurning(true);
  if (value === 'smoke') sound.extinguish();
  if (value === 'flight') sound.fly();
  if (value === 'impact') sound.impact();
  if (value === 'rest') sound.setCandleBurning(true);
  if (value === 'lamp-smoke') sound.extinguish();
  if (value === 'window') sound.setCandleBurning(false);
  if (value === 'returning') {
    // Journey state and the record are independent. Keep the same Audio
    // element, playhead, volume and physical needle across the dark return.
    sound.setCandleBurning(false); sound.paper(false);
    clearTimeout(revealTimer); clearTimeout(closeTimer); clearTimeout(focusTimer);
    open = false; panel.hidden = true; panel.inert = true;
    panel.classList.remove('is-open'); document.body.classList.remove('panel-open');
    album.reset();
  }
  if (value === 'book') { sound.setCandleBurning(false); book.open(); }
}
function openScroll(kind = 'appearance') {
  const expected = kind === 'nature' ? 'window' : 'rest';
  if (open || (world && world.state !== expected)) return;
  sound.lightTouch();
  chapter = kind;
  const nature = kind === 'nature';
  panel.classList.toggle('is-left', nature);
  $('scroll-title').textContent = nature ? 'НРАВ' : 'ОБЛИК';
  $('appearance-content').hidden = nature;
  $('nature-content').hidden = !nature;
  panel.querySelector('.scroll-content').scrollTop = 0;
  open = true;
  clearTimeout(closeTimer); clearTimeout(focusTimer); clearTimeout(revealTimer);
  document.body.classList.add('panel-open');
  world?.setPanel(true);
  $('fallback-card').inert = true;
  // First the wall and its embedded card move as one. Then the paper unrolls.
  revealTimer = setTimeout(() => {
    if (!open) return;
    panel.hidden = false;
    panel.inert = false;
    panel.getBoundingClientRect();
    sound.paper(true);
    requestAnimationFrame(() => {
      if (!open) return;
      panel.classList.add('is-open');
      $('close-scroll').focus({preventScroll: true});
    });
  }, reduced ? 0 : CONFIG.timings.paperDelay * 1000);
}
function closeScroll() {
  if (!open) return;
  open = false;
  clearTimeout(revealTimer); clearTimeout(closeTimer); clearTimeout(focusTimer);
  sound.paper(false);
  panel.classList.remove('is-open');
  panel.inert = true;
  closeTimer = setTimeout(() => {
    panel.hidden = true;
    document.body.classList.remove('panel-open');
    world?.setPanel(false);
    $('fallback-card').inert = false;
    focusTimer = setTimeout(() => (world ? chapter === 'nature' ? windowCard : card : $('fallback-card')).focus({preventScroll: true}), reduced ? 0 : 700);
  }, reduced ? 0 : 1180);
}
ignition.addEventListener('click', async () => {
  if (igniting || world?.state !== 'dark') return;
  igniting = true;
  try { await sound.unlock(); await sound.readyFor('ignite',350); world?.ignite(); }
  finally { igniting = false; }
});
flame.addEventListener('click', () => { void sound.unlock(); world?.start(); });
penCase.addEventListener('click', () => { void sound.unlock(); world?.toggleCase(); });
needle.addEventListener('click', () => { void sound.unlock(); void music.toggle(); });
volume.addEventListener('input', () => { setMusicVolume(Number(volume.value) / 100); sound.volumeTouch(); });
card.addEventListener('click', () => openScroll('appearance'));
$('fallback-card').addEventListener('click', () => openScroll('appearance'));
windowCard.addEventListener('click', () => openScroll('nature'));
lantern.addEventListener('click', () => { void sound.unlock(); world?.goToWindow(); });
returnFlint.addEventListener('click', () => { void sound.unlock(); world?.returnToStart(); });
bookButton.addEventListener('click', () => { void sound.unlock(); world?.openBook(); });
$('close-scroll').addEventListener('click', closeScroll);
addEventListener('keydown', event => {
  if (event.key === 'Escape' && open) { event.preventDefault(); closeScroll(); }
  if (event.key !== 'Tab' || !open || panel.hidden) return;
  const controls = [...panel.querySelectorAll('button,a[href],[tabindex="0"]')].filter(el => !el.hidden && !el.disabled && el.getClientRects().length);
  if (event.shiftKey && document.activeElement === controls[0]) { event.preventDefault(); controls.at(-1)?.focus(); }
  else if (!event.shiftKey && document.activeElement === controls.at(-1)) { event.preventDefault(); controls[0]?.focus(); }
});
try {
  world = await createScene3D({
    canvas: $('scene'), config: CONFIG, onStage: stage, onStrike: () => sound.ignite(),
    initialBookUnlocked: progress.value.bookUnlocked,
    onBookUnlocked: () => progress.update({bookUnlocked: true}),
    onHover: active => { if (active && ['rest','window'].includes(world?.state)) sound.hover(); },
    onCase: expanded => sound.caseToggle(expanded),
    flameButton: flame, cardButton: card, caseButton: penCase, igniteButton: ignition,
    needleButton: needle, volumeControl: volume, lanternButton: lantern,
    windowCardButton: windowCard, returnFlintButton: returnFlint, bookButton, fadeElement: $('scene-fade'),
    onVolume: value => { setMusicVolume(value); sound.volumeTouch(); }, reducedMotion: reduced,
  });
  world.setMusicVolume(CONFIG.music.volume);
  $('loading').classList.add('is-hidden');
  setTimeout(() => { $('loading').hidden = true; }, 650);
} catch (error) {
  console.error('Scene unavailable:', error);
  $('loading').hidden = true; $('scene').hidden = true; $('fallback').hidden = false;
  ignition.hidden = flame.hidden = card.hidden = penCase.hidden = needle.hidden = volume.hidden = lantern.hidden = windowCard.hidden = returnFlint.hidden = bookButton.hidden = true;
  $('hint').textContent = '';
}
for (const target of [ignition, flame, card, penCase, needle, volume, lantern, windowCard, returnFlint, bookButton]) target.style.pointerEvents = 'none';
addEventListener('pagehide', event => {
  if (event.persisted) return;
  clearTimeout(revealTimer); clearTimeout(closeTimer); clearTimeout(focusTimer);
  world?.dispose(); sound.dispose(); music.dispose(); album.dispose(); book.dispose();
  removeEventListener('pointerdown', unlockAudio, {capture: true});
  removeEventListener('keydown', unlockAudio, {capture: true});
});
