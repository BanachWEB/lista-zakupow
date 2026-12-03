import { useEffect, useState } from 'react'
import { collection, doc, getDocs, onSnapshot, query, updateDoc, where, writeBatch } from 'firebase/firestore'
import { db } from '../lib/firebase.js'
import {
  MEALS,
  addDays,
  formatDay,
  formatWeek,
  peopleLabel,
  portionsLabel,
  startOfWeek,
  toDateString,
} from '../lib/plan.js'
import PlanEntryForm from '../components/PlanEntryForm.jsx'

export default function PlanPage({ householdId }) {
  const [monday, setMonday] = useState(() => startOfWeek(new Date()))
  const [entries, setEntries] = useState(null)
  const [recipes, setRecipes] = useState([])
  const [defaultPeople, setDefaultPeople] = useState({})
  // Otwarty formularz: { slot: { data, posilek }, entry } albo null
  const [editing, setEditing] = useState(null)
  const [error, setError] = useState(null)

  const weekStart = toDateString(monday)
  const weekEnd = toDateString(addDays(monday, 6))

  // Przepisy i domyślna liczba osób — niezależne od oglądanego tygodnia
  useEffect(() => {
    const householdRef = doc(db, 'gospodarstwa', householdId)
    const stopHousehold = onSnapshot(
      householdRef,
      (snapshot) => setDefaultPeople(snapshot.data().domyslneOsoby ?? {}),
      (e) => setError(e.message),
    )
    const stopRecipes = onSnapshot(
      collection(householdRef, 'przepisy'),
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))
        list.sort((a, b) => a.nazwa.localeCompare(b.nazwa, 'pl'))
        setRecipes(list)
      },
      (e) => setError(e.message),
    )
    return () => {
      stopHousehold()
      stopRecipes()
    }
  }, [householdId])

  // Wpisy planu z oglądanego tygodnia (daty jako tekst „RRRR-MM-DD” porównują się poprawnie)
  useEffect(() => {
    setEntries(null)
    const planQuery = query(
      collection(db, 'gospodarstwa', householdId, 'plan'),
      where('data', '>=', weekStart),
      where('data', '<=', weekEnd),
    )
    return onSnapshot(
      planQuery,
      (snapshot) => setEntries(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (e) => setError(e.message),
    )
  }, [householdId, weekStart, weekEnd])

  if (error) return <p>Błąd: {error}</p>

  if (editing) {
    return (
      <PlanEntryForm
        entry={editing.entry}
        slot={editing.slot}
        recipes={recipes}
        defaultPeople={defaultPeople}
        householdId={householdId}
        onClose={() => setEditing(null)}
      />
    )
  }

  function toggleShopping(entry) {
    const planRef = collection(db, 'gospodarstwa', householdId, 'plan')
    const showError = (e) => alert('Nie udało się zapisać: ' + e.message)
    const doZakupow = !entry.doZakupow

    if (!entry.gotowanieId) {
      updateDoc(doc(planRef, entry.id), { doZakupow }).catch(showError)
      return
    }
    // Gotowanie na kilka dni kupujemy w całości — zaznaczamy wszystkie jego dni naraz
    // (także te z innego tygodnia, dlatego szukamy po gotowanieId, a nie w oglądanym tygodniu)
    getDocs(query(planRef, where('gotowanieId', '==', entry.gotowanieId)))
      .then((snapshot) => {
        const batch = writeBatch(db)
        snapshot.docs.forEach((d) => batch.update(d.ref, { doZakupow }))
        return batch.commit()
      })
      .catch(showError)
  }

  const recipeName = (id) => recipes.find((r) => r.id === id)?.nazwa ?? '(usunięty przepis)'
  const today = toDateString(new Date())
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  const shoppingCount = entries?.filter((e) => e.doZakupow && !e.kupione).length ?? 0

  return (
    <>
      <h1>Plan</h1>
      <div className="toolbar week-nav">
        <button className="btn" aria-label="Poprzedni tydzień" onClick={() => setMonday(addDays(monday, -7))}>
          ‹
        </button>
        <button className="btn week-label" onClick={() => setMonday(startOfWeek(new Date()))}>
          {formatWeek(monday)}
        </button>
        <button className="btn" aria-label="Następny tydzień" onClick={() => setMonday(addDays(monday, 7))}>
          ›
        </button>
      </div>
      <p className="sub">Do zakupów w tym tygodniu: {shoppingCount}</p>

      {entries === null && <p>Ładowanie planu…</p>}
      {entries &&
        days.map((day) => {
          const date = toDateString(day)
          return (
            <section key={date}>
              <h2 className={`group-title${date === today ? ' today' : ''}`}>
                {formatDay(day)}
                {date === today && ' · dziś'}
              </h2>
              <div className="card">
                {MEALS.map((meal) => {
                  const mealEntries = entries.filter((e) => e.data === date && e.posilek === meal.id)
                  return (
                    <div key={meal.id} className="meal">
                      <div className="meal-head">
                        <span>{meal.nazwa}</span>
                        <button
                          className="btn btn-small"
                          aria-label={`Dodaj: ${meal.nazwa}`}
                          onClick={() => setEditing({ slot: { data: date, posilek: meal.id }, entry: null })}
                        >
                          +
                        </button>
                      </div>
                      {mealEntries.map((entry) => (
                        <div key={entry.id} className={`plan-entry${entry.kupione ? ' bought' : ''}`}>
                          <button
                            className="plan-entry-main"
                            onClick={() => setEditing({ slot: { data: date, posilek: meal.id }, entry })}
                          >
                            {recipeName(entry.przepisId)}
                            <small>
                              {peopleLabel(entry.osoby)}
                              {entry.gotowanieId && ` · gotowanie na ${portionsLabel(entry.porcjeGotowania)}`}
                            </small>
                          </button>
                          {entry.kupione ? (
                            <span className="badge badge-done">kupione</span>
                          ) : (
                            <button
                              className="btn btn-small"
                              aria-pressed={entry.doZakupow}
                              onClick={() => toggleShopping(entry)}
                            >
                              do zakupów
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )
                })}
              </div>
            </section>
          )
        })}
    </>
  )
}
