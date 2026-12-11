// Nawigacja między ekranami przez adres po „#”, np. #/przepisy/frittata/edycja.
// Dzięki temu przycisk „Wstecz” w telefonie (i gest cofania) cofa o jeden ekran,
// a odświeżenie strony zostawia nas w tym samym miejscu. Bez dodatkowej biblioteki:
// używamy wbudowanej historii przeglądarki (history.pushState) i zdarzenia „popstate”.
import { useEffect, useSyncExternalStore } from 'react'

const listeners = new Set()
// Pozycja przewinięcia każdego ekranu — po powrocie „Wstecz” wracamy w to samo miejsce listy
const scrollPositions = new Map()

// Przewijanie po zmianie ekranu ustawiamy sami (App.jsx), nie przeglądarka
history.scrollRestoration = 'manual'

function notify() {
  listeners.forEach((listener) => listener())
}
// popstate = użytkownik cofnął się (albo poszedł do przodu) w historii
window.addEventListener('popstate', notify)

function subscribe(listener) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// Aktualna ścieżka jako tekst, np. 'przepisy/frittata/edycja'
export function currentPath() {
  return decodeURI(location.hash.replace(/^#\/?/, ''))
}

// Hook: części aktualnej ścieżki, np. ['przepisy', 'frittata', 'edycja'].
// Komponent przerysuje się sam przy każdej zmianie ekranu.
export function useRoute() {
  const path = useSyncExternalStore(subscribe, currentPath)
  return path.split('/').filter(Boolean)
}

// Przejście na inny ekran. replace = podmień bieżący wpis historii zamiast dodawać nowy
// (np. po zapisaniu nowego przepisu: „nowy” zamieniamy na jego podgląd).
export function navigate(path, { replace = false } = {}) {
  scrollPositions.set(currentPath(), window.scrollY)
  const url = '#/' + encodeURI(path)
  if (replace) {
    history.replaceState(history.state, '', url)
  } else {
    // depth = ile ekranów „w głąb” weszliśmy w tej aplikacji (patrz goBack)
    history.pushState({ depth: (history.state?.depth ?? 0) + 1 }, '', url)
  }
  notify()
}

// Powrót o jeden ekran (przyciski „← Wróć”, „Anuluj”, zapis formularza).
// Jeśli weszliśmy prosto na ten adres (np. po odświeżeniu), nie ma dokąd się cofnąć
// w aplikacji — wtedy przechodzimy na ekran fallback.
export function goBack(fallback) {
  if ((history.state?.depth ?? 0) > 0) history.back()
  else navigate(fallback, { replace: true })
}

// Zapamiętana pozycja przewinięcia ekranu (fallback, domyślnie 0, gdy wchodzimy pierwszy raz)
export function savedScroll(path, fallback = 0) {
  return scrollPositions.get(path) ?? fallback
}

// Formularz na cały ekran: chowa dolne menu (więcej miejsca, przycisk zapisu przy kciuku).
// Licznik, bo formularz może otworzyć drugi (przepis → nowy produkt).
let openForms = 0
export function useFormScreen() {
  useEffect(() => {
    openForms++
    document.body.classList.add('form-open')
    return () => {
      openForms--
      if (openForms === 0) document.body.classList.remove('form-open')
    }
  }, [])
}
