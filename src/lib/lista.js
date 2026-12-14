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

// Poprawka listy po zmianie posiłku, który już na niej jest (inne danie albo inna liczba osób).
// Odejmuje to, co lista kupowała dla starego wpisu, i dopisuje składniki nowego.
// listItems — pozycje listy (z id); oldEntry / newEntry — wpis planu przed i po zmianie.
// Zwraca { update: [{ id, ilosc, zrodla }], add: [pozycja], remove: [id], needsBuying } — zapis robi wywołujący.
// needsBuying = doszło coś do kupienia, więc posiłek nie może mieć ✓.
export function adjustListForEntry(listItems, oldEntry, newEntry, recipes, products) {
  const recipeChanged = oldEntry.przepisId !== newEntry.przepisId
  // Gotowanie na kilka dni lista kupuje raz, na cały garnek: inna liczba osób jednego dnia nic nie zmienia.
  // Inne danie tego dnia dochodzi jako zwykły posiłek, a garnek zostaje dla pozostałych dni.
  if (oldEntry.gotowanieId && !recipeChanged) return { update: [], add: [], remove: [], needsBuying: false }
  const removed = oldEntry.gotowanieId ? [] : buildShoppingItems([oldEntry], recipes, products).items
  const added = buildShoppingItems([{ ...newEntry, gotowanieId: null }], recipes, products).items

  // Kopia pozycji, na której liczymy (oryginałów nie zmieniamy)
  const work = listItems.map((item) => ({ ...item, zrodla: (item.zrodla ?? []).map((s) => ({ ...s })) }))
  const keyOf = (item) => `${item.produktId}|${item.jednostka}`
  // Starsze listy nie mają przepisId w źródłach — wtedy po skrócie dania (jak w ShoppingList.jsx)
  const isFrom = (source, przepisId) =>
    source.przepisId ? source.przepisId === przepisId : source.skrot === recipes[przepisId]?.skrot
  const round = (n) => Math.round(n * 10) / 10
  const touched = new Set()
  // Już kupione (odhaczone), a stare danie ich nie potrzebuje — liczą się na poczet nowego dania
  const alreadyBought = new Map()

  for (const old of removed) {
    const candidates = work.filter(
      (i) => !i.reczna && keyOf(i) === keyOf(old) && i.zrodla.some((s) => isFrom(s, oldEntry.przepisId)),
    )
    const item = candidates.find((i) => !i.kupione) ?? candidates[0]
    if (!item) continue // np. odhaczone „Mam” przy tworzeniu listy
    const amount = old.zrodla[0].ilosc
    if (item.kupione) {
      // Kupionej pozycji nie ruszamy (leży w koszyku); zapamiętujemy, ile z niej jest „wolne”
      alreadyBought.set(keyOf(old), (alreadyBought.get(keyOf(old)) ?? 0) + amount)
      continue
    }
    const source = item.zrodla.find((s) => isFrom(s, oldEntry.przepisId))
    source.ilosc = round(source.ilosc - amount)
    if (source.ilosc <= 0) item.zrodla = item.zrodla.filter((s) => s !== source)
    touched.add(item)
  }

  const add = []
  let needsBuying = false
  for (const extra of added) {
    // Najpierw wykorzystujemy to, co już kupione; do kupienia zostaje tylko reszta
    const bought = alreadyBought.get(keyOf(extra)) ?? 0
    const amount = round(extra.zrodla[0].ilosc - bought)
    alreadyBought.set(keyOf(extra), Math.max(0, bought - extra.zrodla[0].ilosc))
    if (amount <= 0) continue
    needsBuying = true
    // Dopisujemy do niekupionej pozycji tego samego produktu, a gdy jej nie ma — nowa pozycja
    const item = work.find((i) => !i.reczna && !i.kupione && keyOf(i) === keyOf(extra))
    if (!item) {
      const zrodla = [{ ...extra.zrodla[0], ilosc: amount }]
      add.push({ ...extra, ilosc: Math.ceil(amount - 1e-9), zrodla, kupione: false, kupilKto: null, reczna: false })
      continue
    }
    const source = item.zrodla.find((s) => isFrom(s, newEntry.przepisId))
    if (source) source.ilosc = round(source.ilosc + amount)
    else item.zrodla.push({ ...extra.zrodla[0], ilosc: amount })
    touched.add(item)
  }

  const update = []
  const remove = []
  for (const item of touched) {
    if (!item.zrodla.length) remove.push(item.id)
    else update.push({ id: item.id, ilosc: Math.ceil(item.zrodla.reduce((sum, s) => sum + s.ilosc, 0) - 1e-9), zrodla: item.zrodla })
  }
  return { update, add, remove, needsBuying }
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
