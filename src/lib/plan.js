// Posiłki i daty dla planu tygodniowego.
import { formatNumber } from './produkty.js'

// Kcal i makro jednej porcji przepisu, krótko: „518 kcal · B 47,9 · T 23,3 · W 24,8”
export function macrosLabel(m) {
  if (m?.kcal == null) return 'brak kcal'
  const part = (letter, value) => (value != null ? ` · ${letter} ${formatNumber(value)}` : '')
  return `${formatNumber(m.kcal, 0)} kcal${part('B', m.bialko)}${part('T', m.tluszcz)}${part('W', m.wegle)}`
}

// Suma kcal i makro z kilku przepisów — każdy liczony jako jedna porcja (tyle zjada jedna osoba).
// missing = ile przepisów nie ma wpisanych kcal (suma jest wtedy niepełna).
export function sumMacros(recipes) {
  const total = { kcal: 0, bialko: 0, tluszcz: 0, wegle: 0, missing: 0 }
  for (const r of recipes) {
    if (r?.naPorcje?.kcal == null) {
      total.missing++
      continue
    }
    for (const key of ['kcal', 'bialko', 'tluszcz', 'wegle']) total[key] += r.naPorcje[key] ?? 0
  }
  return total
}

// biernik — do napisu „Dodaj kolację”
// ikona — emoji pory dnia w nagłówku karty posiłku na planie
export const MEALS = [
  { id: 'sniadanie', nazwa: 'Śniadanie', biernik: 'śniadanie', ikona: '☀️' },
  { id: 'obiad', nazwa: 'Obiad', biernik: 'obiad', ikona: '🍽️' },
  { id: 'kolacja', nazwa: 'Kolacja', biernik: 'kolację', ikona: '🌙' },
  { id: 'przekaska', nazwa: 'Przekąska', biernik: 'przekąskę', ikona: '🍎' },
]

// Emoji do wyboru w formularzu przepisu
export const DISH_EMOJI = ['🍝', '🍜', '🍲', '🍛', '🍚', '🥗', '🥪', '🥯', '🍞', '🥐', '🍳', '🥣', '🥞', '🍗', '🥩', '🐟', '🍤', '🌯', '🌮', '🍕', '🍔', '🌶️', '🫑', '🥦', '🍄', '🥔', '🧀', '🥛', '🍎', '🍌', '🍓', '🍰']

// Zgadywanie emoji po nazwie przepisu (pierwsze dopasowanie wygrywa)
const EMOJI_GUESSES = [
  [/makaron|penne|spaghetti|tagliatelle|lasagne|zapiekanka makaronowa/, '🍝'],
  [/udon|ramen|noodle|pho/, '🍜'],
  [/zupa|krem z|rosół|chilli|chili|fasolka|gulasz|leczo/, '🍲'],
  [/curry|ryż/, '🍛'],
  [/sałatk/, '🥗'],
  [/bajgiel/, '🥯'],
  [/bułk|kanapk|ciabat|tost|chleb|panini/, '🥪'],
  [/jajk|jajecznic|omlet|szakszuk/, '🍳'],
  [/owsiank|granol|musli|płatki/, '🥣'],
  [/naleśnik|pancake|gofr/, '🥞'],
  [/kurczak|indyk/, '🍗'],
  [/wołow|wieprz|stek|schab/, '🥩'],
  [/łosoś|ryb|tuńczyk|dorsz/, '🐟'],
  [/krewet/, '🍤'],
  [/tortill|wrap|burrito/, '🌯'],
  [/taco/, '🌮'],
  [/pizz/, '🍕'],
  [/burger/, '🍔'],
  [/serek|skyr|jogurt|twaróg/, '🥛'],
]
const MEAL_EMOJI = { sniadanie: '🍳', obiad: '🍲', kolacja: '🥪', przekaska: '🍎' }

// Emoji przepisu: wybrane w przepisie, a jak nie ma — zgadnięte z nazwy albo z rodzaju posiłku
export function recipeEmoji(recipe) {
  if (!recipe) return '🍽️'
  if (recipe.emoji) return recipe.emoji
  const name = recipe.nazwa.toLowerCase()
  const guess = EMOJI_GUESSES.find(([pattern]) => pattern.test(name))
  return guess?.[1] ?? MEAL_EMOJI[recipe.posilki?.[0]] ?? '🍽️'
}

// Kolor kafelka pod emoji — stały dla przepisu (z id), jeden z 5 odcieni (zmienne --tile-N w index.css)
export function recipeTile(recipe) {
  const id = recipe?.id ?? ''
  let hash = 0
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return `var(--tile-${hash % 5})`
}

// Czy przepis pasuje do filtra (komponent MealFilter).
// filter: 'wszystkie', id posiłku, 'praca' (danie nadaje się do pracy) albo 'bez' (przepis bez rodzaju posiłku).
// Pola przepisu: posilki, np. ['obiad', 'kolacja'], i doPracy (true/false) — to cecha dania, nie pora dnia.
export function matchesMeal(recipe, filter) {
  if (filter === 'wszystkie') return true
  if (filter === 'praca') return recipe.doPracy === true
  if (filter === 'bez') return !recipe.posilki?.length
  return recipe.posilki?.includes(filter) ?? false
}

// Nazwy rodzajów posiłku przepisu, np. „Obiad, Kolacja · do pracy” (w kolejności z MEALS)
export function mealsLabel(recipe) {
  const meals = MEALS.filter((m) => recipe.posilki?.includes(m.id)).map((m) => m.nazwa).join(', ')
  if (!recipe.doPracy) return meals
  return meals ? `${meals} · do pracy` : 'do pracy'
}

// Kolory domowników do wyboru w „Więcej → Personalizacja” (gospodarstwo.kolory.<uid> = id koloru).
// light-dark(): pierwszy odcień w jasnym trybie, drugi w ciemnym.
export const PERSON_COLORS = [
  { id: 'niebieski', nazwa: 'Niebieski', value: 'light-dark(#2f6db5, #6aa8f0)' },
  { id: 'pomaranczowy', nazwa: 'Pomarańczowy', value: 'light-dark(#c06a1f, #f0a35e)' },
  { id: 'fioletowy', nazwa: 'Fioletowy', value: 'light-dark(#7a4fc2, #b595f2)' },
  { id: 'rozowy', nazwa: 'Różowy', value: 'light-dark(#c2417e, #f28ab9)' },
  { id: 'turkusowy', nazwa: 'Turkusowy', value: 'light-dark(#11808a, #4fcfd8)' },
  { id: 'zielony', nazwa: 'Zielony', value: 'light-dark(#3d8a2e, #86d36f)' },
  { id: 'zolty', nazwa: 'Żółty', value: 'light-dark(#9a7400, #e9c43f)' },
  { id: 'grafitowy', nazwa: 'Grafitowy', value: 'light-dark(#4f5b66, #a9b6c2)' },
]

// Kolor osoby: wybrany w Personalizacji, a bez wyboru — po kolei niebieski i pomarańczowy
export function personColorId(household, uid) {
  const index = household?.czlonkowie?.indexOf(uid) ?? 0
  return household?.kolory?.[uid] ?? PERSON_COLORS[Math.max(index, 0) % 2].id
}

const colorValue = (id) => (PERSON_COLORS.find((c) => c.id === id) ?? PERSON_COLORS[0]).value

// „Dla kogo” jest posiłek: wspólne albo któryś z członków gospodarstwa (w kolejności z `czlonkowie`).
// Kolory osób z personColorId(), wspólne = kolory obu osób naraz.
//   color  — tekst (podpis osoby)
//   stripe — pionowy pasek przy posiłku na planie
//   fill   — tło zaznaczonego przycisku
export function planOwners(household) {
  const members = (household?.czlonkowie ?? []).map((uid) => {
    const color = colorValue(personColorId(household, uid))
    return { id: uid, nazwa: household.osoby?.[uid] ?? 'Osoba', color, stripe: color, fill: color }
  })
  const [first, second = first] = members.map((m) => m.color)
  const shared = {
    id: 'wspolne',
    nazwa: 'Wspólne',
    color: 'var(--ink)',
    stripe: `linear-gradient(to bottom, ${first} 50%, ${second} 50%)`,
    fill: `linear-gradient(135deg, ${first} 50%, ${second} 50%)`,
  }
  return [shared, ...members]
}

// Data jako tekst „2026-12-07” według czasu lokalnego (toISOString liczy w UTC i potrafi przesunąć dzień)
export function toDateString(date) {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export function addDays(date, days) {
  const result = new Date(date)
  result.setDate(result.getDate() + days)
  return result
}

// Poniedziałek tygodnia, w którym jest podana data
export function startOfWeek(date) {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const daysSinceMonday = (result.getDay() + 6) % 7 // getDay: niedziela = 0
  return addDays(result, -daysSinceMonday)
}

const dayFormat = new Intl.DateTimeFormat('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' })
const shortFormat = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'short' })

export function formatDay(date) {
  return dayFormat.format(date) // „poniedziałek, 7 grudnia”
}

export function formatShortDay(date) {
  return shortFormat.format(date) // „7 gru”
}

export function formatWeek(monday) {
  return `${shortFormat.format(monday)} – ${shortFormat.format(addDays(monday, 6))}` // „7 gru – 13 gru”
}

// Polska odmiana: forms = ['osoba', 'osoby', 'osób'] → „1 osoba”, „2 osoby”, „5 osób”
export function plural(count, [one, few, many]) {
  if (count === 1) return `1 ${one}`
  const lastDigit = count % 10
  const lastTwo = count % 100
  const isFew = Number.isInteger(count) && lastDigit >= 2 && lastDigit <= 4 && (lastTwo < 12 || lastTwo > 14)
  // Ułamki („1,5 porcji”) dostają formę „many”
  return `${String(count).replace('.', ',')} ${isFew ? few : many}`
}

export const peopleLabel = (count) => plural(count, ['osoba', 'osoby', 'osób'])
export const portionsLabel = (count) => plural(count, ['porcja', 'porcje', 'porcji'])
// Po „na” (biernik): „na 1 porcję”, „na 2 porcje”, „na 5 porcji”
export const portionsForLabel = (count) => plural(count, ['porcję', 'porcje', 'porcji'])
export const daysLabel = (count) => plural(count, ['dzień', 'dni', 'dni'])

// ===== Nowe danie dodawane prosto z planu =====
// Panel planu (np. śniadanie 11.12) otwiera formularz nowego przepisu (#/przepisy/nowy/plan).
// Po zapisie formularz zostawia tu id nowego dania i cofa do panelu, a panel od razu je wybiera.
// { data, posilek, nazwa, przepisId } — w pamięci (po odświeżeniu strony znika, i dobrze).
let recipeFromPlan = null

export function startRecipeFromPlan(slot, nazwa) {
  recipeFromPlan = { data: slot.data, posilek: slot.posilek, nazwa, przepisId: null }
}

// Dane do wstępnego wypełnienia formularza (nazwa z wyszukiwarki, rodzaj posiłku)
export function recipeFromPlanDraft() {
  return recipeFromPlan
}

export function finishRecipeFromPlan(przepisId) {
  if (recipeFromPlan) recipeFromPlan.przepisId = przepisId
}

// Id nowego dania — tylko dla tego samego dnia i posiłku, z którego zaczęliśmy
export function peekRecipeFromPlan(slot) {
  const r = recipeFromPlan
  return r?.przepisId && r.data === slot.data && r.posilek === slot.posilek ? r.przepisId : null
}

export function clearRecipeFromPlan() {
  recipeFromPlan = null
}
