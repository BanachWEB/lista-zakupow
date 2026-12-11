// Kopia zapasowa: zapisuje całą bazę Firestore do jednego pliku JSON.
// Codziennie uruchamia go GitHub Actions w prywatnym repozytorium `lista-zakupow-dane`
// (tam jest workflow i tam trafia plik). Można też uruchomić lokalnie:
//
//   npm run kopia-zapasowa -- <ścieżka-do-pliku.json>
//
// Klucz do bazy:
//   - w GitHub Actions: zmienna FIREBASE_SERVICE_ACCOUNT (Secret z zawartością serviceAccount.json),
//   - lokalnie: plik serviceAccount.json w głównym folderze projektu (NIE trafia do Gita).
//
// Skrypt niczego w bazie nie zmienia — tylko czyta.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { initializeApp, cert } from 'firebase-admin/app'
import { getFirestore, Timestamp } from 'firebase-admin/firestore'

const outputPath = process.argv[2]
if (!outputPath) {
  console.error('Podaj ścieżkę pliku, np.: npm run kopia-zapasowa -- kopia.json')
  process.exit(1)
}

const keyJson = process.env.FIREBASE_SERVICE_ACCOUNT
  ?? (existsSync('serviceAccount.json') && readFileSync('serviceAccount.json', 'utf8'))
if (!keyJson) {
  console.error('Brak klucza: ustaw FIREBASE_SERVICE_ACCOUNT albo połóż serviceAccount.json w głównym folderze.')
  process.exit(1)
}

initializeApp({ credential: cert(JSON.parse(keyJson)) })
const db = getFirestore()

// Wartości z Firestore, których JSON nie zna, zamieniamy na tekst (np. czas utworzenia listy).
// Klucze sortujemy, żeby plik z dnia na dzień różnił się tylko tym, co naprawdę się zmieniło
// (Git pokaże wtedy czytelne różnice).
function toPlain(value) {
  if (value instanceof Timestamp) return value.toDate().toISOString()
  if (Array.isArray(value)) return value.map(toPlain)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, toPlain(value[key])]))
  }
  return value
}

// Przechodzi przez kolekcję i — rekurencyjnie — przez podkolekcje każdego dokumentu
// (np. gospodarstwa → dom → listy → … → pozycje). Dzięki temu nowe kolekcje dodane
// w przyszłości trafią do kopii bez zmiany skryptu.
let documentCount = 0
async function exportCollection(collectionRef) {
  const result = {}
  const snapshot = await collectionRef.orderBy('__name__').get()
  for (const document of snapshot.docs) {
    documentCount++
    const entry = { dane: toPlain(document.data()) }
    const subcollections = await document.ref.listCollections()
    if (subcollections.length > 0) {
      entry.kolekcje = {}
      for (const sub of subcollections.sort((a, b) => a.id.localeCompare(b.id))) {
        entry.kolekcje[sub.id] = await exportCollection(sub)
      }
    }
    result[document.id] = entry
  }
  return result
}

const backup = {}
for (const collectionRef of (await db.listCollections()).sort((a, b) => a.id.localeCompare(b.id))) {
  backup[collectionRef.id] = await exportCollection(collectionRef)
}

writeFileSync(outputPath, JSON.stringify(backup, null, 2) + '\n')
console.log(`Zapisano kopię: ${documentCount} dokumentów → ${outputPath}`)
