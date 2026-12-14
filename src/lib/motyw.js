// Motyw aplikacji: jak w telefonie, zawsze jasny albo zawsze ciemny.
// Zapisany w pamięci przeglądarki (localStorage), nie w bazie: każde urządzenie osobno
// i działa od razu przy starcie, także na ekranie logowania.
// Kolory w index.css używają light-dark(), więc wystarczy ustawić color-scheme na <html>.

export const THEMES = [
  { id: 'auto', nazwa: 'Jak w telefonie' },
  { id: 'jasny', nazwa: 'Jasny' },
  { id: 'ciemny', nazwa: 'Ciemny' },
]

const KEY = 'motyw'
const SCHEMES = { auto: '', jasny: 'light', ciemny: 'dark' }

export function currentTheme() {
  const saved = localStorage.getItem(KEY)
  return saved in SCHEMES ? saved : 'auto'
}

// Kolor paska przeglądarki (meta theme-color w index.html) — tło aplikacji w danym trybie
const BAR_COLORS = { jasny: '#f3efe6', ciemny: '#141815' }

export function applyTheme(theme = currentTheme()) {
  // Pusty napis = wraca styl z index.css („light dark”, czyli jak w telefonie)
  document.documentElement.style.colorScheme = SCHEMES[theme] ?? ''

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
