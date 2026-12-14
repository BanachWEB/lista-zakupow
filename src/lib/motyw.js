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

export function applyTheme(theme = currentTheme()) {
  // Pusty napis = wraca styl z index.css („light dark”, czyli jak w telefonie)
  document.documentElement.style.colorScheme = SCHEMES[theme] ?? ''
}

export function setTheme(theme) {
  localStorage.setItem(KEY, theme)
  applyTheme(theme)
}
