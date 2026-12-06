export function createDraftStore(path) {
  const pointer = 'zjffun:active-draft:' + path;
  const legacy = 'zjffun:page-draft:' + path;
  const prefix = 'zjffun:draft:' + path + ':';
  let active;

  function read(key, storage = localStorage) {
    const raw = storage.getItem(key);
    if (!raw) return;
    try {
      const draft = JSON.parse(raw);
      if (typeof draft.original === 'string' && typeof draft.body === 'string') {
        return { key, raw, ...draft };
      }
    } catch {}
  }

  return {
    current() {
      try {
        const key = sessionStorage.getItem(pointer);
        return (key && read(key)) || read(legacy, sessionStorage);
      } catch {}
    },

    list() {
      try {
        return Object.keys(localStorage)
          .filter(key => key.startsWith(prefix))
          .map(key => read(key))
          .filter(Boolean)
          .sort((a, b) => b.updatedAt - a.updatedAt);
      } catch {
        return [];
      }
    },

    select(draft) {
      active = draft;
    },

    save(draft) {
      try {
        if (!draft) {
          if (active && localStorage.getItem(active.key) === active.raw) localStorage.removeItem(active.key);
          active = undefined;
          sessionStorage.removeItem(pointer);
          sessionStorage.removeItem(legacy);
          return true;
        }

        const own = active?.key.startsWith(prefix) && localStorage.getItem(active.key) === active.raw;
        const key = own ? active.key : prefix + crypto.randomUUID();
        const record = { ...draft, updatedAt: Date.now() };
        const raw = JSON.stringify(record);
        localStorage.setItem(key, raw);
        active = { key, raw, ...record };
        sessionStorage.setItem(pointer, key);
        sessionStorage.removeItem(legacy);
        return true;
      } catch {
        return false;
      }
    },
  };
}
