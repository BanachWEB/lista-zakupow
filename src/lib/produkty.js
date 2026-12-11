// Stałe związane z produktami, używane w kilku miejscach aplikacji.

// Kategorie do sortowania tematycznego (kolejność = kolejność na liście). Zgodne z docs/MODEL-DANYCH.md.
export const CATEGORIES = [
  { id: 'warzywa-owoce', nazwa: 'Warzywa i owoce' },
  { id: 'pieczywo', nazwa: 'Pieczywo' },
  { id: 'nabial', nazwa: 'Nabiał' },
  { id: 'mieso-ryby', nazwa: 'Mięso i ryby' },
  { id: 'wedliny', nazwa: 'Wędliny' },
  { id: 'suche', nazwa: 'Suche (makaron, ryż, mąka…)' },
  { id: 'puszki-sloiki', nazwa: 'Puszki i słoiki' },
  { id: 'tluszcze-przyprawy', nazwa: 'Tłuszcze i przyprawy' },
  { id: 'mrozonki', nazwa: 'Mrożonki' },
  { id: 'napoje-przekaski', nazwa: 'Napoje i przekąski' },
  { id: 'chemia', nazwa: 'Chemia' },
  { id: 'inne', nazwa: 'Inne' },
]

export const UNIT_LABELS = { g: 'g', ml: 'ml', szt: 'szt.', opak: 'opak.' }

export function categoryName(id) {
  return CATEGORIES.find((c) => c.id === id)?.nazwa ?? id
}

// Do wyszukiwania: małe litery i bez polskich znaków („zolty” znajdzie „żółty”)
export function normalizeText(text) {
  return text
    .toLowerCase()
    .replace(/ł/g, 'l')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
}

// Czytelne id z nazwy, np. „Ser żółty” → „ser-zolty”; gdy zajęte, dokleja -2, -3…
export function makeUniqueId(name, takenIds) {
  const base = normalizeText(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'bez-nazwy'
  let id = base
  for (let n = 2; takenIds.has(id); n++) id = `${base}-${n}`
  return id
}

// Liczba z pola tekstowego: przyjmuje przecinek („1,5”); puste lub błędne → null
export function parseNumber(text) {
  const value = Number(String(text).trim().replace(',', '.'))
  return String(text).trim() === '' || Number.isNaN(value) ? null : value
}

// Liczba po polsku: przecinek i zaokrąglenie, np. 35.62 → „35,6”, 711 → „711”
export function formatNumber(value, digits = 1) {
  return new Intl.NumberFormat('pl-PL', { maximumFractionDigits: digits }).format(value)
}
