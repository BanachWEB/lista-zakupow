import { useState } from 'react'
import { addDoc, collection, deleteDoc, doc, updateDoc } from 'firebase/firestore'
import { db } from '../lib/firebase.js'
import { normalizeText } from '../lib/produkty.js'
import { MEALS, formatDay, peopleLabel } from '../lib/plan.js'

// Dodawanie posiłku do planu (entry = null) albo zmiana istniejącego wpisu.
// slot — { data: '2026-12-07', posilek: 'obiad' }
export default function PlanEntryForm({ entry, slot, recipes, defaultPeople, householdId, onClose }) {
  const isNew = !entry
  const [recipeId, setRecipeId] = useState(entry?.przepisId ?? null)
  const [people, setPeople] = useState(entry?.osoby ?? defaultPeople[slot.posilek] ?? 1)
  const [search, setSearch] = useState('')

  const planRef = collection(db, 'gospodarstwa', householdId, 'plan')
  const recipe = recipes.find((r) => r.id === recipeId)
  const mealName = MEALS.find((m) => m.id === slot.posilek)?.nazwa
  const [year, month, day] = slot.data.split('-').map(Number)
  const showError = (e) => alert('Nie udało się zapisać: ' + e.message)

  function handleSave() {
    // Jak w innych formularzach: nie czekamy na serwer, zapis dojdzie, gdy będzie internet
    if (isNew) {
      addDoc(planRef, {
        data: slot.data,
        posilek: slot.posilek,
        przepisId: recipeId,
        osoby: people,
        doZakupow: false,
        kupione: false,
        listaId: null,
        dlaKogo: 'wspolne',
      }).catch(showError)
    } else {
      updateDoc(doc(planRef, entry.id), { przepisId: recipeId, osoby: people }).catch(showError)
    }
    onClose()
  }

  function handleDelete() {
    deleteDoc(doc(planRef, entry.id)).catch(showError)
    onClose()
  }

  const query = normalizeText(search.trim())
  const matches = recipes.filter((r) => !query || normalizeText(r.nazwa).includes(query))

  return (
    <>
      <button className="btn" onClick={onClose}>
        ← Plan
      </button>
      <h1 style={{ marginTop: 16 }}>{mealName}</h1>
      <p className="sub">{formatDay(new Date(year, month - 1, day))}</p>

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
          <div className="card">
            {matches.map((r) => (
              <button key={r.id} className="row" onClick={() => setRecipeId(r.id)}>
                <span className="row-main">
                  {r.nazwa}
                  <small>{r.porcje ? `porcje w przepisie: ${r.porcje}` : 'brak liczby porcji'}</small>
                </span>
              </button>
            ))}
            {matches.length === 0 && <p className="row">Nic nie pasuje.</p>}
          </div>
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
                <small>{recipe.porcje ? `porcje w przepisie: ${recipe.porcje}` : 'brak liczby porcji'}</small>
              </span>
              <button className="btn" onClick={() => setRecipeId(null)}>
                Zmień
              </button>
            </div>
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

          <div className="actions">
            <button className="btn btn-primary" onClick={handleSave}>
              {isNew ? 'Dodaj do planu' : 'Zapisz'}
            </button>
            <button className="btn" onClick={onClose}>
              Anuluj
            </button>
          </div>
        </>
      )}

      {!isNew && (
        <button className="btn btn-danger" onClick={handleDelete}>
          Usuń z planu
        </button>
      )}
    </>
  )
}
