// Obliczanie listy zakupów z posiłków zaznaczonych w planie (zasady: CLAUDE.md → „Logika listy zakupów”).
import { UNIT_LABELS } from './produkty.js'

// Zamienia wpisy planu na pozycje listy.
// entries  — wpisy planu (z doZakupow), recipes/products — obiekty { id: dane }
// Zwraca { items, warnings }. Pozycja: { produktId, nazwa, ilosc, jednostka, zrodla, sekcja, kategoria, wDomu }.
export function buildShoppingItems(entries, recipes, products) {
  const warnings = []

  // 1. „Porcje do kupienia”: gotowanie na kilka dni liczy się raz (porcjeGotowania),
  //    pojedynczy posiłek — tyle porcji, ile osób.
  const cookings = new Map()
  for (const entry of entries) {
    if (entry.gotowanieId) {
      if (!cookings.has(entry.gotowanieId)) {
        cookings.set(entry.gotowanieId, { przepisId: entry.przepisId, porcje: entry.porcjeGotowania })
      }
    } else {
      cookings.set(entry.id, { przepisId: entry.przepisId, porcje: entry.osoby })
    }
  }

  // 2. Składniki × (porcje do kupienia / porcje w przepisie), sumowane po produkcie i jednostce
  const items = new Map()
  for (const { przepisId, porcje } of cookings.values()) {
    const recipe = recipes[przepisId]
    if (!recipe) {
      warnings.push('W planie jest usunięty przepis — pominięty.')
      continue
    }
    if (!recipe.porcje) {
      warnings.push(`„${recipe.nazwa}” nie ma liczby porcji — pominięty. Uzupełnij ją w edycji przepisu.`)
      continue
    }
    const factor = porcje / recipe.porcje

    for (const ingredient of recipe.skladniki) {
      const product = products[ingredient.produktId]
      if (product?.niekupowany) continue // np. woda

      const key = `${ingredient.produktId}|${ingredient.jednostka}`
      if (!items.has(key)) {
        items.set(key, {
          produktId: ingredient.produktId,
          nazwa: product?.nazwa ?? ingredient.produktId,
          ilosc: 0,
          jednostka: ingredient.jednostka,
          zrodla: [],
          sekcja: product?.sekcja ?? null,
          kategoria: product?.kategoria ?? 'inne',
          wDomu: product?.wDomu ?? false,
        })
      }
      const item = items.get(key)
      const amount = ingredient.ilosc * factor
      item.ilosc += amount

      // To samo danie dwa razy (np. dwa osobne obiady) → jedno źródło z sumą.
      // przepisId — żeby wiedzieć, kiedy wszystkie składniki dania są kupione (✓ na planie).
      const source = item.zrodla.find((s) => s.przepisId === przepisId)
      if (source) source.ilosc += amount
      else item.zrodla.push({ przepisId, skrot: recipe.skrot, ilosc: amount })
    }
  }

  // 3. Zaokrąglenie: kupujemy w górę (0,5 główki czosnku → 1 szt., 312,5 g → 313 g)
  const result = [...items.values()].map((item) => ({
    ...item,
    ilosc: Math.ceil(item.ilosc - 1e-9),
    zrodla: item.zrodla.map((s) => ({ ...s, ilosc: Math.round(s.ilosc * 10) / 10 })),
  }))
  result.sort((a, b) => a.nazwa.localeCompare(b.nazwa, 'pl'))
  return { items: result, warnings: [...new Set(warnings)] }
}

// „750 g”, „2 szt.”; pusta ilość (ręczna pozycja bez ilości) → ''
export function formatAmount(ilosc, jednostka) {
  if (ilosc == null) return ''
  return `${String(ilosc).replace('.', ',')} ${UNIT_LABELS[jednostka] ?? jednostka ?? ''}`.trim()
}

// Skąd pochodzi pozycja. Jedno danie → sama nazwa („hawajska”), bo ilość jest już obok.
// Kilka dań → z podziałem ilości („jajka 250 · makaron 500”; jednostka jest przy ilości łącznej).
export function formatSources(zrodla) {
  const sources = zrodla ?? []
  if (sources.length === 1) return sources[0].skrot
  return sources.map((s) => `${s.skrot} ${String(s.ilosc).replace('.', ',')}`).join(' · ')
}

// Nazwa listy z zakresu dat posiłków, np. „Zakupy 7–9 gru”
export function listName(entries) {
  const dates = entries.map((e) => e.data).sort()
  if (!dates.length) return 'Zakupy'
  const format = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'short' })
  const toDate = (text) => {
    const [y, m, d] = text.split('-').map(Number)
    return new Date(y, m - 1, d)
  }
  const first = format.format(toDate(dates[0]))
  const last = format.format(toDate(dates[dates.length - 1]))
  return first === last ? `Zakupy ${first}` : `Zakupy ${first} – ${last}`
}

// Kolory sekcji na liście (jak w docs/referencja-wygladu-listy.html), po kolei w kółko
export const GROUP_COLORS = ['#b07a3c', '#3f9b4f', '#c98a2e', '#5f9e5a', '#3a8fc2']

// Emoji grupy na liście: sekcje sklepu (trasa) i kategorie (tematycznie). Nieznana grupa → 🛒
const GROUP_EMOJI = {
  // sekcje Lidla (dane-startowe/sklep.json)
  wejscie: '🥜',
  pieczywo: '🥖',
  'owoce-warzywa': '🥦',
  puszki: '🥫',
  'lewa-sciana': '🍝',
  'mieso-ryby': '🥩',
  'lodowka-kiszonki': '🥒',
  'lodowka-lisciaste': '🥬',
  'lodowka-dania': '🍱',
  'lodowka-kielbasy': '🌭',
  'lodowka-wedliny': '🥓',
  nabial: '🧀',
  fit: '🥣',
  zamrazarka: '🧊',
  napoje: '🥤',
  chemia: '🧴',
  // kategorie (src/lib/produkty.js)
  'warzywa-owoce': '🥦',
  wedliny: '🥓',
  suche: '🍝',
  'puszki-sloiki': '🥫',
  'tluszcze-przyprawy': '🫒',
  mrozonki: '🧊',
  'napoje-przekaski': '🥤',
}

export function groupEmoji(id) {
  return GROUP_EMOJI[id] ?? '🛒'
}

// Wpis z pola „Dopisz produkt…” rozbity na nazwę i (opcjonalnie) ilość z jednostką.
// „mleko 2 l” → { nazwa: 'mleko', ilosc: 2000, jednostka: 'ml' }; „papier toaletowy” → bez ilości.
// Liczba bez jednostki = sztuki. kg i l zamieniamy na g i ml (jak w produktach).
const UNIT_WORDS = { g: ['g', 1], kg: ['g', 1000], ml: ['ml', 1], l: ['ml', 1000], szt: ['szt', 1], opak: ['opak', 1] }
export function parseQuickItem(text) {
  const match = text.trim().match(/^(.+?)\s+(\d+(?:[.,]\d+)?)\s*(kg|g|ml|l|szt|opak)?\.?$/i)
  if (!match) return { nazwa: text.trim(), ilosc: null, jednostka: null }
  const [unit, factor] = UNIT_WORDS[(match[3] ?? 'szt').toLowerCase()]
  return { nazwa: match[1].trim(), ilosc: Number(match[2].replace(',', '.')) * factor, jednostka: unit }
}
