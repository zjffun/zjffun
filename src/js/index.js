const root = document.documentElement;
const toggle = document.querySelector('.theme-toggle');
const systemTheme = matchMedia('(prefers-color-scheme: dark)');

function syncTheme() {
  const dark = root.dataset.theme ? root.dataset.theme === 'dark' : systemTheme.matches;
  toggle.setAttribute('aria-pressed', String(dark));
}

syncTheme();
toggle.hidden = false;
systemTheme.addEventListener('change', syncTheme);
toggle.addEventListener('click', () => {
  root.dataset.theme = toggle.getAttribute('aria-pressed') === 'true' ? 'light' : 'dark';
  try { localStorage.setItem('theme', root.dataset.theme); } catch {}
  syncTheme();
});

const languageLink = document.querySelector('[data-lang]');
languageLink?.addEventListener('click', () => {
  try { localStorage.setItem('langCode', languageLink.dataset.lang); } catch {}
});

const filters = document.querySelector('.filters');
if (filters) {
  const rows = [...document.querySelectorAll('.entries li')];
  const empty = document.querySelector('.no-matches');
  function applyFilters() {
    const query = new URLSearchParams(location.search);
    const kind = query.get('kind');
    const radio = [...filters.elements.kind].find(input => input.value === kind);
    (radio || filters.elements.kind[0]).checked = true;
    filters.elements.notes.checked = query.get('notes') === '1';
    for (const row of rows) {
      row.hidden = (radio && kind !== 'all' && !row.dataset.kinds.split(' ').includes(kind)) ||
        (filters.elements.notes.checked && row.dataset.note !== 'true');
    }
    empty.hidden = rows.some(row => !row.hidden);
    if (languageLink) languageLink.search = location.search;
  }
  filters.addEventListener('change', () => {
    const url = new URL(location.href);
    const kind = filters.elements.kind.value;
    if (kind === 'all') url.searchParams.delete('kind');
    else url.searchParams.set('kind', kind);
    if (filters.elements.notes.checked) url.searchParams.set('notes', '1');
    else url.searchParams.delete('notes');
    history.replaceState(null, '', url);
    applyFilters();
  });
  filters.hidden = false;
  applyFilters();
  window.addEventListener('pageshow', applyFilters);
}
