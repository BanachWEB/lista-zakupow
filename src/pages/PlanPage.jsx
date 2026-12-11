import { useEffect, useState } from 'react'
import { collection, doc, getDocs, onSnapshot, query, updateDoc, where, writeBatch } from 'firebase/firestore'
import { db } from '../lib/firebase.js'
import {
  MEALS,
  addDays,
  formatDay,
  formatWeek,
  peopleLabel,
  planOwners,
  portionsForLabel,
  startOfWeek,
  toDateString,
} from '../lib/plan.js'
import PlanEntryForm from '../components/PlanEntryForm.jsx'
import { goBack, navigate, useRoute } from '../lib/nawigacja.js'

export default function PlanPage({ householdId, userId }) {
  const [monday, setMonday] = useState(() => startOfWeek(new Date()))
  const [entries, setEntries] = useState(null)
  const [recipes, setRecipes] = useState([])
  const [household, setHousehold] = useState(null)
  // Filtr planu: 'wszyscy' albo uid osoby (wtedy widać jej posiłki i wspólne)
  const [filter, setFilter] = useState('wszyscy')
  // Otwarty formularz z adresu: #/plan/<data>/<posiłek>/nowy albo #/plan/<data>/<posiłek>/<id wpisu>
  const [, routeDate, routeMeal, routeEntry] = useRoute()
  const [error, setError] = useState(null)

  const weekStart = toDateString(monday)
  const weekEnd = toDateString(addDays(monday, 6))

  // Przepisy i gospodarstwo (domowników, domyślną liczbę osób) — niezależne od oglądanego tygodnia
  useEffect(() => {
    const householdRef = doc(db, 'gospodarstwa', householdId)
    const stopHousehold = onSnapshot(
      householdRef,
      (snapshot) => setHousehold(snapshot.data()),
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

  const owners = planOwners(household)
  const ownerOf = (entry) => owners.find((o) => o.id === entry.dlaKogo) ?? owners[0]

  // Wpis szukamy w oglądanym tygodniu; jeśli go nie ma (np. po odświeżeniu na innym tygodniu), pokazujemy plan
  const editingEntry = routeEntry && routeEntry !== 'nowy' ? entries?.find((e) => e.id === routeEntry) : null
  const editing = routeEntry === 'nowy' || editingEntry
  if (editing) {
    return (
      <PlanEntryForm
        key={routeEntry}
        entry={editingEntry ?? null}
        slot={{ data: routeDate, posilek: routeMeal }}
        recipes={recipes}
        defaultPeople={household?.domyslneOsoby ?? {}}
        owners={owners}
        // Gdy oglądasz plan jednej osoby, nowy posiłek podpowiada się dla niej
        defaultOwner={filter === 'wszyscy' ? 'wspolne' : filter}
        householdId={householdId}
        onClose={() => goBack('plan')}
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
  // Licznik zakupów zawsze dla wszystkich — lista zakupów jest wspólna
  const shoppingCount = entries?.filter((e) => e.doZakupow && !e.kupione).length ?? 0
  const isVisible = (entry) => filter === 'wszyscy' || entry.dlaKogo === 'wspolne' || entry.dlaKogo === filter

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
      <div className="segmented">
        <button className="btn" style={{ '--fill': owners[0].fill }} aria-pressed={filter === 'wszyscy'} onClick={() => setFilter('wszyscy')}>
          Wszyscy
        </button>
        {owners.slice(1).map((o) => (
          <button
            key={o.id}
            className="btn"
            style={{ '--fill': o.fill }}
            aria-pressed={filter === o.id}
            onClick={() => setFilter(o.id)}
          >
            {o.nazwa}
            {o.id === userId && ' (ja)'}
          </button>
        ))}
      </div>
      <p className="sub" style={{ marginTop: 8 }}>
        Do zakupów w tym tygodniu: {shoppingCount}
      </p>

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
                  const mealEntries = entries.filter(
                    (e) => e.data === date && e.posilek === meal.id && isVisible(e),
                  )
                  return (
                    <div key={meal.id} className="meal">
                      <div className="meal-head">
                        <span>{meal.nazwa}</span>
                        <button
                          className="btn btn-small"
                          aria-label={`Dodaj: ${meal.nazwa}`}
                          onClick={() => navigate(`plan/${date}/${meal.id}/nowy`)}
                        >
                          +
                        </button>
                      </div>
                      {mealEntries.map((entry) => (
                        <div
                          key={entry.id}
                          className={`plan-entry${entry.kupione ? ' bought' : ''}`}
                          style={{ '--c': ownerOf(entry).color, '--stripe': ownerOf(entry).stripe }}
                        >
                          <button
                            className="plan-entry-main"
                            onClick={() => navigate(`plan/${date}/${meal.id}/${entry.id}`)}
                          >
                            {recipeName(entry.przepisId)}
                            <small>
                              <span className="owner">{ownerOf(entry).nazwa}</span> · {peopleLabel(entry.osoby)}
                              {entry.gotowanieId && ` · gotowanie na ${portionsForLabel(entry.porcjeGotowania)}`}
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
