// Motyw aplikacji: jak w telefonie, zawsze jasny albo zawsze ciemny.
// Zapisany w pamięci przeglądarki (localStorage), nie w bazie: każde urządzenie osobno
// i działa od razu przy starcie, także na ekranie logowania.
// Ciemne kolory w index.css włącza atrybut data-motyw="ciemny" na <html> — ustawiamy go tutaj.

export const THEMES = [
  { id: 'auto', nazwa: 'Jak w telefonie' },
  { id: 'jasny', nazwa: 'Jasny' },
  { id: 'ciemny', nazwa: 'Ciemny' },
]

const KEY = 'motyw'
// Tryb telefonu (jasny/ciemny) — do „Jak w telefonie”
const systemDark = window.matchMedia('(prefers-color-scheme: dark)')

export function currentTheme() {
  const saved = localStorage.getItem(KEY)
  return THEMES.some((t) => t.id === saved) ? saved : 'auto'
}

// Kolor paska przeglądarki (meta theme-color w index.html) — tło aplikacji w danym trybie
const BAR_COLORS = { jasny: '#f3efe6', ciemny: '#141815' }

export function applyTheme(theme = currentTheme()) {
  const dark = theme === 'ciemny' || (theme === 'auto' && systemDark.matches)
  document.documentElement.dataset.motyw = dark ? 'ciemny' : 'jasny'

  // Pasek przeglądarki: w index.html są dwa wpisy, dla jasnego i ciemnego systemu.
  // Przy wybranym motywie oba dostają ten sam kolor, żeby pasek nie szedł za systemem.
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
    meta.dataset.original ??= meta.content // kolor z index.html, do powrotu na „Jak w telefonie”
    meta.content = BAR_COLORS[theme] ?? meta.dataset.original
  }
}

export function setTheme(theme) {
  localStorage.setItem(KEY, theme)
  applyTheme(theme)
}

// „Jak w telefonie”: gdy telefon przełączy się na tryb ciemny/jasny (np. wieczorem), aplikacja też
systemDark.addEventListener('change', () => applyTheme())
