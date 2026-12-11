import { useEffect, useRef, useState } from 'react'
import { collection, doc, getDocs, onSnapshot, query, updateDoc, where, writeBatch } from 'firebase/firestore'
import { db } from '../lib/firebase.js'
import {
  MEALS,
  addDays,
  formatDay,
  formatWeek,
  macrosLabel,
  peopleLabel,
  planOwners,
  portionsForLabel,
  startOfWeek,
  sumMacros,
  toDateString,
} from '../lib/plan.js'
import PlanEntryForm from '../components/PlanEntryForm.jsx'
import { goBack, navigate, useRoute } from '../lib/nawigacja.js'
import Icon from '../components/Icon.jsx'
import DayNutrition from '../components/DayNutrition.jsx'

// Skróty dni tygodnia na pasku (od poniedziałku)
const WEEKDAYS = ['pn', 'wt', 'śr', 'czw', 'pt', 'sb', 'nd']
const todayIndex = () => (new Date().getDay() + 6) % 7

export default function PlanPage({ householdId, userId }) {
  const [monday, setMonday] = useState(() => startOfWeek(new Date()))
  // Który dzień tygodnia oglądamy (0 = poniedziałek). Na start dzisiejszy.
  const [dayIndex, setDayIndex] = useState(todayIndex)
  const touchStart = useRef(null)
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

  const recipeOf = (id) => recipes.find((r) => r.id === id)
  const recipeName = (id) => recipeOf(id)?.nazwa ?? '(usunięty przepis)'
  const today = toDateString(new Date())
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  const day = days[dayIndex]
  const date = toDateString(day)
  // Licznik zakupów zawsze dla wszystkich — lista zakupów jest wspólna
  const shoppingCount = entries?.filter((e) => e.doZakupow && !e.kupione).length ?? 0
  const isVisible = (entry) => filter === 'wszyscy' || entry.dlaKogo === 'wspolne' || entry.dlaKogo === filter
  const visibleOn = (d) => entries?.filter((e) => e.data === d && isVisible(e)) ?? []

  // Podsumowanie dnia dla każdej osoby: jej posiłki + wspólne, po jednej porcji z każdego.
  // Przy filtrze osoby — tylko ta osoba.
  const dayTotals = owners
    .slice(1)
    .filter((o) => filter === 'wszyscy' || o.id === filter)
    .map((o) => {
      const own = (entries ?? []).filter((e) => e.data === date && (e.dlaKogo === 'wspolne' || e.dlaKogo === o.id))
      return { owner: o, count: own.length, totals: sumMacros(own.map((e) => recipeOf(e.przepisId))) }
    })
    .filter((t) => t.count > 0)

  // Przejście o dzień (przesunięcie palcem) — przy końcu tygodnia przechodzi do sąsiedniego tygodnia
  function moveDay(step) {
    const next = dayIndex + step
    if (next < 0 || next > 6) setMonday(addDays(monday, step * 7))
    setDayIndex((next + 7) % 7)
  }

  function goToday() {
    setMonday(startOfWeek(new Date()))
    setDayIndex(todayIndex())
  }

  // Przesunięcie palcem w bok o co najmniej 60 px (i bardziej w bok niż w pionie) = następny/poprzedni dzień
  function handleTouchEnd(event) {
    if (!touchStart.current) return
    const touch = event.changedTouches[0]
    const dx = touch.clientX - touchStart.current.x
    const dy = touch.clientY - touchStart.current.y
    touchStart.current = null
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) moveDay(dx < 0 ? 1 : -1)
  }

  return (
    <>
      <div className="plan-head">
        <h1>Plan</h1>
        {date !== today && (
          <button className="btn btn-small" onClick={goToday}>
            Dziś
          </button>
        )}
      </div>

      <div className="week-nav">
        <button className="btn btn-small btn-icon" aria-label="Poprzedni tydzień" onClick={() => setMonday(addDays(monday, -7))}>
          <Icon name="wstecz" size={20} />
        </button>
        <span className="week-label">{formatWeek(monday)}</span>
        <button className="btn btn-small btn-icon" aria-label="Następny tydzień" onClick={() => setMonday(addDays(monday, 7))}>
          <Icon name="dalej" size={20} />
        </button>
      </div>

      {/* Pasek tygodnia: stuknij dzień; kropka = są posiłki tego dnia */}
      <div className="week-strip">
        {days.map((d, i) => {
          const dString = toDateString(d)
          return (
            <button
              key={dString}
              className={`week-day${dString === today ? ' today' : ''}`}
              aria-pressed={i === dayIndex}
              aria-label={formatDay(d)}
              onClick={() => setDayIndex(i)}
            >
              <small>{WEEKDAYS[i]}</small>
              <b>{d.getDate()}</b>
              <i className={visibleOn(dString).length ? 'dot' : 'dot off'} />
            </button>
          )
        })}
      </div>

      <div className="segmented owner-filter">
        <button className="btn btn-small" style={{ '--fill': owners[0].fill }} aria-pressed={filter === 'wszyscy'} onClick={() => setFilter('wszyscy')}>
          Wszyscy
        </button>
        {owners.slice(1).map((o) => (
          <button
            key={o.id}
            className="btn btn-small"
            style={{ '--fill': o.fill }}
            aria-pressed={filter === o.id}
            onClick={() => setFilter(o.id)}
          >
            {o.nazwa}
            {o.id === userId && ' (ja)'}
          </button>
        ))}
      </div>

      {shoppingCount > 0 && (
        <button className="shopping-cta" onClick={() => navigate('lista')}>
          <span>
            <Icon name="lista" size={20} /> {shoppingCount} do zakupów w tym tygodniu
          </span>
          <b>Lista →</b>
        </button>
      )}

      <h2 className={`group-title${date === today ? ' today' : ''}`}>
        {formatDay(day)}
        {date === today && ' · dziś'}
      </h2>

      {dayTotals.length > 0 && (
        <div className="card day-totals">
          {dayTotals.map((t) => (
            <DayNutrition key={t.owner.id} owner={t.owner} totals={t.totals} goal={household?.cele?.[t.owner.id]} />
          ))}
        </div>
      )}

      {entries === null && <p>Ładowanie planu…</p>}
      {entries && (
        <div
          className="card day-card"
          onTouchStart={(e) => (touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
          onTouchEnd={handleTouchEnd}
        >
          {MEALS.map((meal) => {
            const mealEntries = visibleOn(date).filter((e) => e.posilek === meal.id)
            return (
              <div key={meal.id} className="meal">
                <div className="meal-head">{meal.nazwa}</div>
                {mealEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className={`plan-entry${entry.kupione ? ' bought' : ''}`}
                    style={{ '--c': ownerOf(entry).color, '--stripe': ownerOf(entry).stripe }}
                  >
                    <button className="plan-entry-main" onClick={() => navigate(`plan/${date}/${meal.id}/${entry.id}`)}>
                      {recipeName(entry.przepisId)}
                      <small>
                        <span className="owner">{ownerOf(entry).nazwa}</span> · {peopleLabel(entry.osoby)}
                        {entry.gotowanieId && ` · gotowanie na ${portionsForLabel(entry.porcjeGotowania)}`}
                      </small>
                      <small className="entry-macros">{macrosLabel(recipeOf(entry.przepisId)?.naPorcje)}</small>
                    </button>
                    {entry.kupione ? (
                      <span className="badge badge-done">kupione</span>
                    ) : (
                      <button
                        className="cart-toggle"
                        aria-pressed={entry.doZakupow}
                        aria-label={entry.doZakupow ? 'Do zakupów — odznacz' : 'Dodaj do zakupów'}
                        onClick={() => toggleShopping(entry)}
                      >
                        <Icon name="lista" size={22} />
                      </button>
                    )}
                  </div>
                ))}
                <button className="add-meal" onClick={() => navigate(`plan/${date}/${meal.id}/nowy`)}>
                  + Dodaj {meal.biernik}
                </button>
              </div>
            )
          })}
        </div>
      )}
      <p className="sub swipe-hint">Przesuń palcem w bok, żeby zmienić dzień.</p>
    </>
  )
}
