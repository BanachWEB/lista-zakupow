// Jednorazowy import przepisów z Fitatu do Firestore.
// Czyta fitatu-eksport.json, zamienia składniki na nasze produkty według mapowanie-fitatu.json
// (łączenie duplikatów, jednostki, sztuki), dodaje nowe produkty i zapisuje przepisy.
//
// Próba (nic nie zapisuje, tylko pokazuje wynik):  npm run importuj-fitatu
// Zapis do bazy:                                   npm run importuj-fitatu -- --zapisz
// Potrzebne do zapisu: serviceAccount.json w głównym folderze (jak przy zaladuj.js).
import { readFileSync } from 'node:fs'

const GOSPODARSTWO_ID = 'dom'
const SAVE = process.argv.includes('--zapisz')

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'))
}

const fitatu = readJson('dane-startowe/fitatu-eksport.json')
const mapping = readJson('dane-startowe/mapowanie-fitatu.json')
const shop = readJson('dane-startowe/sklep.json')

// Trasa po dodaniu nowych sekcji (każda wstawiana zaraz za sekcją z pola "po")
function withNewSections(sections) {
  const result = [...sections]
  for (const { po, ...section } of mapping.noweSekcje) {
    if (result.some((s) => s.id === section.id)) continue
    const index = result.findIndex((s) => s.id === po)
    if (index === -1) throw new Error(`Nowa sekcja ${section.id}: nie ma sekcji "${po}"`)
    result.splice(index + 1, 0, section)
  }
  return result
}

const sectionIds = new Set(withNewSections(shop.sekcje).map((s) => s.id))
const categories = new Set([
  'pieczywo', 'warzywa-owoce', 'nabial', 'mieso-ryby', 'wedliny', 'suche', 'puszki-sloiki',
  'tluszcze-przyprawy', 'mrozonki', 'napoje-przekaski', 'chemia', 'inne',
])
const productIds = new Set([...shop.produkty, ...mapping.noweProdukty].map((p) => p.id))
const errors = []

// --- Sprawdzenie nowych produktów ---
for (const p of mapping.noweProdukty) {
  if (!sectionIds.has(p.sekcja)) errors.push(`Produkt ${p.id}: nieznana sekcja "${p.sekcja}"`)
  if (!categories.has(p.kategoria)) errors.push(`Produkt ${p.id}: nieznana kategoria "${p.kategoria}"`)
}
for (const [id, changes] of Object.entries(mapping.zmianyProduktow)) {
  if (!shop.produkty.some((p) => p.id === id)) errors.push(`Zmiana produktu: nie ma produktu "${id}" w sklep.json`)
  if (changes.sekcja && !sectionIds.has(changes.sekcja)) errors.push(`Zmiana produktu ${id}: nieznana sekcja "${changes.sekcja}"`)
}

// --- Zamiana ilości na jednostkę produktu ---
function round(n) {
  return Math.round(n * 100) / 100
}

function convertIngredient(ingredient, productId) {
  const unitDef = mapping.jednostki[productId]
  const unit = unitDef?.jednostka ?? 'g'

  if (unit !== 'szt') {
    // g i ml traktujemy jako równe (1 g ≈ 1 ml) — tak poprawiamy np. tuńczyka zapisanego w ml
    return { ilosc: round(ingredient.ilosc), jednostka: unit }
  }

  // Sztuki: najpierw liczba sztuk/ząbków podana przez Fitatu, w ostateczności przeliczenie z gramów
  const measure = ingredient.miara?.match(/^([\d.]+) × (sztuka|ząbek)$/)
  if (measure?.[2] === 'sztuka') return { ilosc: round(Number(measure[1])), jednostka: 'szt' }
  if (measure?.[2] === 'ząbek' && unitDef.zabkiNaSzt) {
    return { ilosc: round(Number(measure[1]) / unitDef.zabkiNaSzt), jednostka: 'szt' }
  }
  return { ilosc: round(ingredient.ilosc / unitDef.gNaSzt), jednostka: 'szt' }
}

// --- Zamiana przepisów ---
const recipes = []
for (const source of fitatu) {
  const meta = mapping.przepisy[source.nazwa]
  if (!meta) {
    errors.push(`Przepis "${source.nazwa}": brak id i skrótu w mapowaniu`)
    continue
  }

  const ingredients = []
  for (const ingredient of source.skladniki) {
    const productId = mapping.skladniki[ingredient.nazwaFitatu]
    if (!productId) {
      errors.push(`Przepis "${source.nazwa}": brak mapowania składnika "${ingredient.nazwaFitatu}"`)
      continue
    }
    if (!productIds.has(productId)) errors.push(`Składnik "${ingredient.nazwaFitatu}": nieznany produkt "${productId}"`)

    // Ten sam produkt dwa razy w jednym przepisie (np. dwa sosy sojowe) → jedna pozycja
    const converted = convertIngredient(ingredient, productId)
    const existing = ingredients.find((s) => s.produktId === productId && s.jednostka === converted.jednostka)
    if (existing) {
      existing.ilosc = round(existing.ilosc + converted.ilosc)
      existing.nazwaFitatu += ' + ' + ingredient.nazwaFitatu
    } else {
      ingredients.push({ produktId: productId, ...converted, nazwaFitatu: ingredient.nazwaFitatu })
    }
  }

  recipes.push({
    id: meta.id,
    data: {
      nazwa: source.nazwa,
      skrot: meta.skrot,
      porcje: source.porcje,
      naPorcje: source.naPorcje,
      skladniki: ingredients,
      dlaKogo: 'wspolne',
      zrodlo: 'fitatu',
    },
  })
}

const duplicateIds = recipes.map((r) => r.id).filter((id, i, all) => all.indexOf(id) !== i)
if (duplicateIds.length) errors.push(`Powtórzone id przepisów: ${duplicateIds.join(', ')}`)

// --- Raport ---
const usedProducts = new Set(recipes.flatMap((r) => r.data.skladniki.map((s) => s.produktId)))
console.log(`Przepisy: ${recipes.length}`)
console.log(`Nowe produkty: ${mapping.noweProdukty.length} (do sprawdzenia w sklepie: ${mapping.noweProdukty.filter((p) => p.niepotwierdzone).length})`)
console.log(`Produkty użyte w przepisach: ${usedProducts.size}`)
console.log(`Trasa: ${withNewSections(shop.sekcje).map((s) => s.nazwa).join(' → ')}`)
console.log('')
for (const recipe of recipes) {
  const { nazwa, porcje, skladniki } = recipe.data
  console.log(`${nazwa} (${porcje} porcji)`)
  for (const s of skladniki) console.log(`   ${s.produktId} ${s.ilosc} ${s.jednostka}`)
}

if (errors.length) {
  console.error('\nBŁĘDY:')
  for (const e of errors) console.error(' - ' + e)
  process.exit(1)
}

if (!SAVE) {
  console.log('\nTo była próba — nic nie zapisano. Zapis: npm run importuj-fitatu -- --zapisz')
  process.exit(0)
}

// --- Zapis do Firestore ---
const { initializeApp, cert } = await import('firebase-admin/app')
const { getFirestore } = await import('firebase-admin/firestore')
initializeApp({ credential: cert(readJson('serviceAccount.json')) })
const household = getFirestore().doc(`gospodarstwa/${GOSPODARSTWO_ID}`)

if ((await household.collection('przepisy').doc('frittata').get()).exists) {
  console.error('Przepisy z Fitatu są już w bazie. Nic nie zmieniam.')
  process.exit(1)
}

const batch = household.firestore.batch()

// Nowe sekcje dopisujemy do trasy zapisanej w bazie (mogła się już zmienić względem sklep.json)
const shopInDb = (await household.get()).data().sklep
batch.update(household, { sklep: { ...shopInDb, sekcje: withNewSections(shopInDb.sekcje) } })

for (const { id, ...product } of mapping.noweProdukty) {
  batch.set(household.collection('produkty').doc(id), product)
}
for (const [id, changes] of Object.entries(mapping.zmianyProduktow)) {
  batch.update(household.collection('produkty').doc(id), changes)
}
for (const recipe of recipes) {
  batch.set(household.collection('przepisy').doc(recipe.id), recipe.data)
}
for (const id of mapping.usunPrzepisy) {
  batch.delete(household.collection('przepisy').doc(id))
}
await batch.commit()
console.log(`\nZapisano: ${mapping.noweProdukty.length} nowych produktów, ${recipes.length} przepisów.`)
