/** Fold-out photographs. Image URLs and crops are supplied by config.js. */
export function initPhotoAlbum({ images = [], onToggle = () => {} } = {}) {
  const tab = document.querySelector('#photo-tab');
  const accordion = document.querySelector('#photo-accordion');
  const stack = document.querySelector('#photo-stack');
  if (!tab || !accordion || !stack) return { reset() {}, dispose() {} };
  let open = false;
  let disposed = false;
  const cleanups = [];
  stack.replaceChildren();
  const available = images.filter(image => image && typeof image.src === 'string' && image.src.trim());
  // Each fold stays attached at its top edge; the complete sequence lasts 1s.
  const foldLag = available.length > 1 ? 240 / (available.length - 1) : 0;
  accordion.closest('.appearance')?.classList.toggle('is-empty', available.length === 0);
  for (const [index, config] of available.entries()) {
    const frame = document.createElement('figure');
    frame.className = 'photo-frame';
    frame.style.setProperty('--fold-open-delay', `${Math.round(index * foldLag)}ms`);
    frame.style.setProperty('--fold-close-delay', `${Math.round((available.length - index - 1) * foldLag)}ms`);
    frame.style.setProperty('--photo-tilt', `${index % 2 ? .45 : -.35}deg`);
    const window = document.createElement('div');
    window.className = 'photo-window';
    const image = document.createElement('img');
    image.className = 'photo-image';
    if (index === 0) image.id = 'appearance-image';
    image.alt = config.alt || 'Нрайт';
    image.decoding = 'async';
    image.loading = 'eager';
    image.draggable = false;
    const position = typeof config.position === 'string' ? config.position : '50% 28%';
    const zoom = Number.isFinite(Number(config.zoom)) ? Math.max(1, Math.min(2.5, Number(config.zoom))) : 1.15;
    window.style.setProperty('--photo-position', position);
    window.style.setProperty('--photo-zoom', String(zoom));
    if (config.aspect && Number(config.aspect) > .3 && Number(config.aspect) < 2) window.style.setProperty('--photo-aspect', String(config.aspect));
    const error = () => frame.classList.add('is-unavailable');
    image.addEventListener('error', error);
    cleanups.push(() => image.removeEventListener('error', error));
    image.src = config.src;
    window.append(image);
    frame.append(window);
    stack.append(frame);
  }
  function setOpen(next, announce = true) {
    if (disposed) return;
    open = Boolean(next);
    tab.setAttribute('aria-expanded', String(open));
    tab.setAttribute('aria-label', open ? 'Сложить фотографии Нрайт' : 'Развернуть фотографии Нрайт');
    accordion.setAttribute('aria-hidden', String(!open));
    accordion.inert = !open;
    accordion.classList.toggle('is-open', open);
    if (announce) onToggle(open);
  }
  function toggle() { setOpen(!open); }
  tab.addEventListener('click', toggle);
  setOpen(false, false);
  return {
    reset() { setOpen(false, false); },
    dispose() {
      if (disposed) return;
      tab.removeEventListener('click', toggle);
      cleanups.forEach(fn => fn());
      disposed = true;
    }
  };
}
