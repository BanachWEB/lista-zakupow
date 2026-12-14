import { useEffect, useState } from 'react'
import { addDoc, collection, deleteDoc, doc, getDoc, getDocs, setDoc, updateDoc, writeBatch } from 'firebase/firestore'
import { db } from '../lib/firebase.js'
import { showError, showMessage } from '../lib/komunikaty.js'
import { adjustListForEntry } from '../lib/lista.js'
import { normalizeText } from '../lib/produkty.js'
import { MEALS, addDays, clearRecipeFromPlan, peekRecipeFromPlan, startRecipeFromPlan, macrosLabel, daysLabel, formatDay, formatShortDay, matchesMeal, peopleLabel, portionsForLabel, portionsLabel, toDateString } from '../lib/plan.js'
import MealFilter from './MealFilter.jsx'
import { navigate } from '../lib/nawigacja.js'

// Dodawanie posiłku do planu (entry = null) albo zmiana istniejącego wpisu.
// slot — { data: '2026-12-07', posilek: 'obiad' }
// Nowy posiłek można dodać od razu na kilka dni z rzędu — to jedno „gotowanie” (patrz docs/MODEL-DANYCH.md).
// owners — lista „dla kogo” z planOwners(); defaultOwner — podpowiedź dla nowego posiłku.
export default function PlanEntryForm({ entry, slot, recipes, defaultPeople, owners, defaultOwner, householdId, onClose }) {
  const isNew = !entry
  // Wspólny posiłek: domyślna liczba osób z ustawień gospodarstwa; posiłek jednej osoby: 1
  const peopleFor = (ownerId) => (ownerId === 'wspolne' ? (defaultPeople[slot.posilek] ?? 1) : 1)
  // Po powrocie z „Nowe danie” od razu wybrane jest świeżo zapisane danie
  const [recipeId, setRecipeId] = useState(() => peekRecipeFromPlan(slot) ?? entry?.przepisId ?? null)
  const [owner, setOwner] = useState(entry?.dlaKogo ?? defaultOwner)
  const [people, setPeople] = useState(entry?.osoby ?? peopleFor(entry?.dlaKogo ?? defaultOwner))
  // null = liczba dni podpowiadana automatycznie (porcje ÷ osoby); liczba = wybrana ręcznie
  const [chosenDays, setChosenDays] = useState(null)
  const [search, setSearch] = useState('')
  // Filtr rodzaju posiłku — na start taki, jak posiłek w planie (np. przy śniadaniu „Śniadanie”)
  const [mealFilter, setMealFilter] = useState(slot.posilek)

  const planRef = collection(db, 'gospodarstwa', householdId, 'plan')
  const recipe = recipes.find((r) => r.id === recipeId)
  const mealName = MEALS.find((m) => m.id === slot.posilek)?.nazwa
  const [year, month, day] = slot.data.split('-').map(Number)
  const slotDate = new Date(year, month - 1, day)
  const saveError = showError()

  // Np. 4 porcje dla 2 osób → 2 dni; chili 5 porcji dla 1 osoby → 5 dni
  const suggestedDays = recipe?.porcje ? Math.max(1, Math.floor(recipe.porcje / people)) : 1
  const days = chosenDays ?? suggestedDays
  const eaten = people * days

  // Odebrane — czyścimy, żeby kolejne otwarcie panelu nie wybrało go znowu
  useEffect(() => clearRecipeFromPlan(), [])

  // Danie, którego nie ma w bazie (np. „skyr waniliowy”): formularz nowego przepisu,
  // po zapisie wracamy tutaj z wybranym daniem
  function newRecipe() {
    startRecipeFromPlan(slot, search.trim())
    navigate('przepisy/nowy/plan')
  }

  function chooseRecipe(id) {
    setRecipeId(id)
    setChosenDays(null) // nowy przepis → znowu podpowiadamy liczbę dni
  }

  function chooseOwner(ownerId) {
    setOwner(ownerId)
    setPeople(peopleFor(ownerId))
    setChosenDays(null)
  }

  function handleSave() {
    // Jak w innych formularzach: nie czekamy na serwer, zapis dojdzie, gdy będzie internet
    const newEntry = {
      posilek: slot.posilek,
      przepisId: recipeId,
      osoby: people,
      doZakupow: false,
      kupione: false,
      listaId: null,
      dlaKogo: owner,
    }

    if (!isNew) {
      const changes = { przepisId: recipeId, osoby: people, dlaKogo: owner }
      // Posiłek jest już na liście, a zmienia się danie albo liczba osób — lista musi się poprawić
      if (entry.listaId && (recipeId !== entry.przepisId || people !== entry.osoby)) {
        saveWithList(changes).catch(saveError)
      } else {
        updateDoc(doc(planRef, entry.id), changes).catch(saveError)
      }
    } else if (days === 1) {
      addDoc(planRef, { ...newEntry, data: slot.data }).catch(saveError)
    } else {
      // Kilka dni = jedno gotowanie: wspólne id i liczba ugotowanych porcji (cały przepis albo więcej,
      // jeśli zjecie więcej, niż daje przepis). Lista zakupów kupi składniki raz, na całe gotowanie.
      const cookingId = doc(planRef).id // doc() bez id losuje nowe id, nic nie zapisując
      const cookedPortions = Math.max(recipe.porcje ?? 0, eaten)
      const batch = writeBatch(db)
      for (let i = 0; i < days; i++) {
        batch.set(doc(planRef), {
          ...newEntry,
          data: toDateString(addDays(slotDate, i)),
          gotowanieId: cookingId,
          porcjeGotowania: cookedPortions,
        })
      }
      batch.commit().catch(saveError)
    }
    onClose()
  }

  // Zmiana posiłku z listy: jednym zapisem (batch) wpis planu i pozycje jego listy.
  // Składniki starego dania znikają z listy, nowego dochodzą (lib/lista.js → adjustListForEntry).
  // Zakończonej listy nie ruszamy.
  async function saveWithList(changes) {
    const householdRef = doc(db, 'gospodarstwa', householdId)
    const listRef = doc(householdRef, 'listy', entry.listaId)
    const [list, itemsSnap, productsSnap] = await Promise.all([
      getDoc(listRef),
      getDocs(collection(listRef, 'pozycje')),
      getDocs(collection(householdRef, 'produkty')),
    ])
    const batch = writeBatch(db)
    const entryChanges = { ...changes }
    if (list.data()?.status === 'aktywna') {
      const toMap = (docs) => Object.fromEntries(docs.map((d) => [d.id, d]))
      const { update, add, remove, needsBuying } = adjustListForEntry(
        itemsSnap.docs.map((d) => ({ id: d.id, ...d.data() })),
        entry,
        { ...entry, ...changes },
        toMap(recipes),
        toMap(productsSnap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      )
      update.forEach(({ id, ...data }) => batch.update(doc(listRef, 'pozycje', id), data))
      add.forEach((item) => batch.set(doc(collection(listRef, 'pozycje')), item))
      remove.forEach((id) => batch.delete(doc(listRef, 'pozycje', id)))
      if (needsBuying) entryChanges.kupione = false // nowe składniki czekają na zakup — bez ✓
    }
    batch.update(doc(planRef, entry.id), entryChanges)
    await batch.commit()
  }

  function handleDelete() {
    const { id, ...data } = entry
    deleteDoc(doc(planRef, id)).catch(saveError)
    // Cofnięcie = zapis tego samego wpisu pod tym samym id
    showMessage(`Usunięto z planu: ${recipe?.nazwa ?? 'posiłek'}`, {
      undo: () => setDoc(doc(planRef, id), data).catch(saveError),
    })
    onClose()
  }

  // Podsumowanie pod liczbą dni: ile porcji zostaje albo brakuje
  function portionsSummary() {
    if (!recipe.porcje) return 'Przepis nie ma liczby porcji — uzupełnij ją w edycji przepisu.'
    if (days === 1) {
      return eaten >= recipe.porcje
        ? `Kupisz składniki na ${portionsForLabel(eaten)}.`
        : `Kupisz składniki na ${eaten} z ${recipe.porcje} porcji (część przepisu).`
    }
    const leftover = recipe.porcje - eaten
    if (leftover > 0) {
      const label = portionsLabel(leftover)
      const verb = label.endsWith('porcje') ? 'Zostaną' : 'Zostanie' // „zostaną 2 porcje”, „zostanie 5 porcji”
      return `Gotujesz cały przepis. ${verb} ${label} (np. do zamrażarki).`
    }
    if (leftover === 0) return 'Gotujesz cały przepis — nic nie zostaje.'
    return `To więcej niż przepis (${portionsLabel(recipe.porcje)}) — kupisz składniki na ${portionsForLabel(eaten)}.`
  }

  const query = normalizeText(search.trim())
  const found = recipes.filter((r) => !query || normalizeText(r.nazwa).includes(query))
  const matches = found.filter((r) => matchesMeal(r, mealFilter))
  // Przy filtrze pory dnia (np. „Kolacja”) przepisy jeszcze bez rodzaju posiłku pokazujemy pod spodem,
  // żeby nie znikały z wyboru. Przy „Wszystkie” i „Do pracy” ta grupa nie ma sensu.
  const isMealFilter = MEALS.some((m) => m.id === mealFilter)
  const untagged = isMealFilter ? found.filter((r) => matchesMeal(r, 'bez')) : []

  const recipeRow = (r) => (
    <button key={r.id} className="row" onClick={() => chooseRecipe(r.id)}>
      <span className="row-main">
        {r.nazwa}
        <small>{macrosLabel(r.naPorcje)}</small>
      </span>
    </button>
  )

  return (
    <>
      {/* Formularz jest w panelu od dołu (Sheet) — nagłówek z „✕” zamiast „← Plan” */}
      <div className="sheet-head">
        <div>
          <h2>{mealName}</h2>
          <p className="sub">{formatDay(slotDate)}</p>
        </div>
        <button className="round-add" aria-label="Zamknij" onClick={onClose}>
          ✕
        </button>
      </div>

      {!recipe ? (
        <>
          <div className="toolbar">
            <input
              type="search"
              className="input"
              placeholder="Szukaj przepisu…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <MealFilter value={mealFilter} onChange={setMealFilter} />
          <div className="card">
            <button className="row new-dish-row" onClick={newRecipe}>
              <span className="round-add" aria-hidden="true">
                +
              </span>
              <span className="row-main">{search.trim() ? `Nowe danie „${search.trim()}”` : 'Nowe danie'}</span>
            </button>
            {matches.map(recipeRow)}
          </div>
          {untagged.length > 0 && (
            <>
              <p className="group-title">Bez rodzaju posiłku</p>
              <div className="card">{untagged.map(recipeRow)}</div>
            </>
          )}
          {entry && (
            <button className="btn" onClick={() => setRecipeId(entry.przepisId)}>
              Zostaw poprzedni przepis
            </button>
          )}
        </>
      ) : (
        <>
          <div className="card">
            <div className="row">
              <span className="row-main">
                {recipe.nazwa}
                <small>
                  {macrosLabel(recipe.naPorcje)} na porcję
                  <br />
                  {recipe.porcje ? `porcje w przepisie: ${recipe.porcje}` : 'brak liczby porcji'}
                </small>
              </span>
              <button className="btn" onClick={() => setRecipeId(null)}>
                Zmień
              </button>
            </div>
          </div>

          <p className="field-label">Dla kogo?</p>
          <div className="segmented">
            {owners.map((o) => (
              <button
                key={o.id}
                className="btn"
                style={{ '--fill': o.fill }}
                aria-pressed={owner === o.id}
                onClick={() => chooseOwner(o.id)}
              >
                {o.nazwa}
              </button>
            ))}
          </div>

          <p className="field-label">Dla ilu osób?</p>
          <div className="stepper">
            <button className="btn" aria-label="Mniej osób" onClick={() => setPeople(Math.max(1, people - 1))}>
              −
            </button>
            <strong>{peopleLabel(people)}</strong>
            <button className="btn" aria-label="Więcej osób" onClick={() => setPeople(people + 1)}>
              +
            </button>
          </div>

          {isNew && (
            <>
              <p className="field-label">Na ile dni z rzędu?</p>
              <div className="stepper">
                <button className="btn" aria-label="Mniej dni" onClick={() => setChosenDays(Math.max(1, days - 1))}>
                  −
                </button>
                <strong>{daysLabel(days)}</strong>
                <button className="btn" aria-label="Więcej dni" onClick={() => setChosenDays(days + 1)}>
                  +
                </button>
              </div>
              {/* Stała wysokość (.days-summary) — panel nie skacze, gdy napis zmienia długość.
                  Krótkie daty („14 gru”), żeby zakres mieścił się w jednej linijce. */}
              <p className="sub days-summary">
                {days > 1 && (
                  <>
                    {mealName}: {formatShortDay(slotDate)} – {formatShortDay(addDays(slotDate, days - 1))}
                    <br />
                  </>
                )}
                {portionsSummary()}
              </p>
            </>
          )}

          {entry?.gotowanieId && (
            <p className="sub" style={{ marginTop: 8 }}>
              Ten posiłek jest częścią gotowania na kilka dni. Zmiana dotyczy tylko tego dnia.
            </p>
          )}

          {!isNew && (
            <button className="btn btn-danger" onClick={handleDelete}>
              Usuń z planu
            </button>
          )}

          <div className="actions action-bar">
            <button className="btn btn-primary" onClick={handleSave}>
              {isNew ? 'Dodaj do planu' : 'Zapisz'}
            </button>
            <button className="btn" onClick={onClose}>
              Anuluj
            </button>
          </div>
        </>
      )}
    </>
  )
}
