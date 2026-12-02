// Jednorazowe załadowanie danych startowych do Firestore.
// Tworzy gospodarstwo (członkowie, trasa sklepu) i wczytuje produkty oraz przepisy z tego folderu.
//
// Uruchomienie (z głównego folderu projektu):  npm run zaladuj-dane
// Potrzebne:
//   - serviceAccount.json w głównym folderze (klucz z konsoli Firebase, NIE trafia do Gita)
//   - UID_JA i UID_PARTNERKA w .env.local (z konsoli Firebase: Authentication → Users)
//
// Jeśli gospodarstwo już istnieje, skrypt się zatrzymuje, żeby nie nadpisać zmian z aplikacji.
// Wymuszenie nadpisania:  npm run zaladuj-dane -- --nadpisz
import { readFileSync, readdirSync } from 'node:fs'
import { initializeApp, cert } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'

const GOSPODARSTWO_ID = 'dom'

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'))
}

process.loadEnvFile('.env.local')
const { UID_JA, UID_PARTNERKA } = process.env
if (!UID_JA || !UID_PARTNERKA) {
  console.error('Brak UID_JA lub UID_PARTNERKA w .env.local')
  process.exit(1)
}

initializeApp({ credential: cert(readJson('serviceAccount.json')) })
const db = getFirestore()

const householdRef = db.doc(`gospodarstwa/${GOSPODARSTWO_ID}`)
if ((await householdRef.get()).exists && !process.argv.includes('--nadpisz')) {
  console.error(`Gospodarstwo "${GOSPODARSTWO_ID}" już istnieje. Nic nie zmieniam (użyj --nadpisz, jeśli na pewno).`)
  process.exit(1)
}

const shop = readJson('dane-startowe/sklep.json')
const recipeFiles = readdirSync('dane-startowe/przepisy').filter((f) => f.endsWith('.json'))

// Batch = wszystkie zapisy naraz: albo wejdą wszystkie, albo żaden (limit 500 zapisów).
const batch = db.batch()

batch.set(householdRef, {
  nazwa: 'Dom',
  czlonkowie: [UID_JA, UID_PARTNERKA],
  osoby: { [UID_JA]: 'Ja', [UID_PARTNERKA]: 'Partnerka' },
  domyslneOsoby: { sniadanie: 2, obiad: 2, kolacja: 1, przekaska: 1 },
  sklep: { nazwa: shop.sklep, sekcje: shop.sekcje },
})

for (const { id, ...product } of shop.produkty) {
  batch.set(householdRef.collection('produkty').doc(id), product)
}

for (const file of recipeFiles) {
  const { id, ...recipe } = readJson(`dane-startowe/przepisy/${file}`)
  batch.set(householdRef.collection('przepisy').doc(id), recipe)
}

await batch.commit()
console.log(
  `Gotowe: gospodarstwo "${GOSPODARSTWO_ID}", ${shop.sekcje.length} sekcji sklepu, ` +
    `${shop.produkty.length} produktów, ${recipeFiles.length} przepisy.`,
)
