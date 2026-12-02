const KEY = 'nrait.journey.v1';
const empty = () => ({version: 1, bookUnlocked: false, memoriesUnlocked: false, bookPage: null});

function validate(value) {
  if (!value || value.version !== 1) return empty();
  const bookUnlocked = value.bookUnlocked === true;
  return {
    version: 1,
    bookUnlocked,
    memoriesUnlocked: bookUnlocked && value.memoriesUnlocked === true,
    bookPage: bookUnlocked && typeof value.bookPage === 'string' && /^[a-z][a-z0-9:_-]{0,119}$/.test(value.bookPage) ? value.bookPage : null,
  };
}

/** Completed milestones only. A blocked store still permits this visit to work. */
export function createJourneyProgress(storage) {
  if (storage === undefined) { try { storage = globalThis.localStorage; } catch { storage = null; } }
  let value;
  try { value = validate(JSON.parse(storage?.getItem(KEY) || 'null')); } catch { value = empty(); }
  return {
    get value() { return {...value}; },
    update(patch = {}) {
      // Completion is monotonic; a later page change cannot erase a milestone.
      value = validate({
        ...value,
        bookUnlocked: value.bookUnlocked || patch.bookUnlocked === true,
        memoriesUnlocked: value.memoriesUnlocked || patch.memoriesUnlocked === true,
        bookPage: typeof patch.bookPage === 'string' ? patch.bookPage : value.bookPage,
      });
      try { storage?.setItem(KEY, JSON.stringify(value)); } catch { /* In-memory progress is retained. */ }
      return {...value};
    },
  };
}
