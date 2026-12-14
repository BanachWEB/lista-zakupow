import { useEffect, useRef, useState } from 'react'
import { collection, doc, getDocs, onSnapshot, query, updateDoc, where, writeBatch } from 'firebase/firestore'
import { db } from '../lib/firebase.js'
import { showError, showMessage } from '../lib/komunikaty.js'
import {
  MEALS,
  addDays,
  formatDay,
  formatWeek,
  planOwners,
  recipeEmoji,
  recipeTile,
  startOfWeek,
  sumMacros,
  toDateString,
} from '../lib/plan.js'
import PlanEntryForm from '../components/PlanEntryForm.jsx'
import Sheet from '../components/Sheet.jsx'
import { goBack, navigate, useRoute } from '../lib/nawigacja.js'
import Icon from '../components/Icon.jsx'
import DayNutrition from '../components/DayNutrition.jsx'
import { formatNumber } from '../lib/produkty.js'

// Skróty dni tygodnia na pasku (od poniedziałku)
const WEEKDAYS = ['pn', 'wt', 'śr', 'czw', 'pt', 'sb', 'nd']
const todayIndex = () => (new Date().getDay() + 6) % 7
// Posiłki, które muszą być zaplanowane, żeby dzień był „pełny”
const FULL_DAY_MEALS = ['sniadanie', 'obiad', 'kolacja']

export default function PlanPage({ householdId, userId }) {
  const [monday, setMonday] = useState(() => startOfWeek(new Date()))
  // Który dzień tygodnia oglądamy (0 = poniedziałek). Na start dzisiejszy.
  const [dayIndex, setDayIndex] = useState(todayIndex)
  const touchStart = useRef(null)
  const [entries, setEntries] = useState(null)
  const [recipes, setRecipes] = useState([])
  const [household, setHousehold] = useState(null)
  // Filtr planu: 'wszyscy' albo uid osoby (wtedy widać jej posiłki i wspólne).
  // Dopóki nie stukniesz w kółko — widok domyślny z Personalizacji (gospodarstwo.widokPlanu.<uid>).
  const [chosenFilter, setFilter] = useState(null)
  // Dla kogo nowy posiłek: osoba z kafelka, w którym stuknięto „+” (podpowiedź w panelu)
  const [newOwner, setNewOwner] = useState(null)
  const [notBought, setNotBought] = useState([])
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
    // Jeszcze niekupione posiłki od 30 dni wstecz (z każdego tygodnia) — do przycisku „Dodaj wszystko do listy”.
    // 30 dni wstecz, bo gotowanie na kilka dni zaznaczamy w całości, także dni, które minęły.
    // Bez tej granicy zapytanie czytałoby z czasem setki starych posiłków przy każdym wejściu na plan.
    // W zapytaniu jeden warunek (data), „niekupione” sprawdzamy tutaj — Firestore przy dwóch
    // (kupione + data) wymagałby dodatkowego indeksu.
    const since = toDateString(addDays(new Date(), -30))
    const stopNotBought = onSnapshot(
      query(collection(householdRef, 'plan'), where('data', '>=', since)),
      (snapshot) =>
        setNotBought(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })).filter((e) => e.kupione === false)),
      (e) => setError(e.message),
    )
    return () => {
      stopHousehold()
      stopRecipes()
      stopNotBought()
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

  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i))
  const day = days[dayIndex]
  const date = toDateString(day)
  // Kierunek animacji przy zmianie dnia: późniejszy dzień wjeżdża z prawej, wcześniejszy z lewej.
  // (Zmiana stanu w trakcie rysowania — wzorzec z dokumentacji Reacta „dostosuj stan, gdy zmienia się prop”.)
  // Hooki (useState itd.) muszą być przed każdym wczesnym „return” — React rozpoznaje je po kolejności.
  const [slide, setSlide] = useState({ date, dir: 0 })
  if (slide.date !== date) setSlide({ date, dir: date > slide.date ? 1 : -1 })

  if (error) return <p>Błąd: {error}</p>

  const owners = planOwners(household)
  const filter = chosenFilter ?? (household?.widokPlanu?.[userId] === 'ja' ? userId : 'wszyscy')

  // Wpis szukamy w oglądanym tygodniu; jeśli go nie ma (np. po odświeżeniu na innym tygodniu), pokazujemy plan
  const editingEntry = routeEntry && routeEntry !== 'nowy' ? entries?.find((e) => e.id === routeEntry) : null
  const editing = routeEntry === 'nowy' || editingEntry
  // Dodawanie / edycja posiłku w panelu od dołu, nad planem (plan widać pod spodem)
  const closeForm = () => goBack('plan')
  const sheet = editing && (
    <Sheet label="Posiłek w planie" onClose={closeForm}>
      <PlanEntryForm
        key={routeEntry}
        entry={editingEntry ?? null}
        slot={{ data: routeDate, posilek: routeMeal }}
        recipes={recipes}
        defaultPeople={household?.domyslneOsoby ?? {}}
        owners={owners}
        // Nowy posiłek podpowiada się dla osoby, w której kafelku stuknięto „+”
        defaultOwner={newOwner ?? (filter === 'wszyscy' ? 'wspolne' : filter)}
        householdId={householdId}
        onClose={closeForm}
      />
    </Sheet>
  )

  function toggleShopping(entry) {
    const planRef = collection(db, 'gospodarstwa', householdId, 'plan')
    const doZakupow = !entry.doZakupow

    if (!entry.gotowanieId) {
      updateDoc(doc(planRef, entry.id), { doZakupow }).catch(showError())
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
      .catch(showError())
  }

  const recipeOf = (id) => recipes.find((r) => r.id === id)
  const recipeName = (id) => recipeOf(id)?.nazwa ?? '(usunięty przepis)'
  const today = toDateString(new Date())
  // Licznik zakupów zawsze dla wszystkich — lista zakupów jest wspólna
  // (w koszyku i jeszcze nie na liście — czekają na „Utwórz listę”)
  const shoppingCount = entries?.filter((e) => e.doZakupow && !e.listaId && !e.kupione).length ?? 0
  // „Dodaj wszystko do listy”: niekupione, niezaznaczone i nie na liście posiłki od dziś, ze wszystkich tygodni.
  // Gotowanie na kilka dni zaznaczamy w całości (także dni, które minęły) — tak jak pojedynczy koszyk.
  const futureCookings = new Set(notBought.filter((e) => e.data >= today && e.gotowanieId).map((e) => e.gotowanieId))
  const toAdd = notBought.filter(
    (e) => !e.doZakupow && !e.listaId && (e.data >= today || futureCookings.has(e.gotowanieId)),
  )

  function addAllToShopping() {
    const planRef = collection(db, 'gospodarstwa', householdId, 'plan')
    const setAll = (doZakupow) => {
      const batch = writeBatch(db)
      toAdd.forEach((e) => batch.update(doc(planRef, e.id), { doZakupow }))
      return batch.commit().catch(showError())
    }
    setAll(true)
    // Cofnięcie odznacza dokładnie te posiłki, które przycisk zaznaczył
    showMessage(`Dodano do zakupów: ${toAdd.length}`, { undo: () => setAll(false) })
  }
  const isVisible = (entry) => filter === 'wszyscy' || entry.dlaKogo === 'wspolne' || entry.dlaKogo === filter
  const visibleOn = (d) => entries?.filter((e) => e.data === d && isVisible(e)) ?? []

  // Kcal i makro osoby: jej posiłki + wspólne tego dnia, po jednej porcji z każdego
  const members = owners.slice(1)
  const entriesOf = (owner) =>
    (entries ?? []).filter((e) => e.data === date && (e.dlaKogo === 'wspolne' || e.dlaKogo === owner.id))
  const totalsOf = (owner) => sumMacros(entriesOf(owner).map((e) => recipeOf(e.przepisId)))
  // Widok jednej osoby — pierścień tej osoby. Widok „A+B” — pierścienie obu obok siebie.
  const ringOwners = filter === 'wszyscy' ? members : members.filter((o) => o.id === filter)
  // Pełny dzień (pełna kropka na pasku tygodnia): każda osoba z widoku ma śniadanie, obiad i kolację —
  // swoje albo wspólne. Przekąski się nie liczą.
  const isDayFull = (d) =>
    ringOwners.length > 0 &&
    ringOwners.every((owner) =>
      FULL_DAY_MEALS.every((mealId) =>
        entries?.some((e) => e.data === d && e.posilek === mealId && (e.dlaKogo === 'wspolne' || e.dlaKogo === owner.id)),
      ),
    )
  const dotClass = (d) => (isDayFull(d) ? 'dot' : visibleOn(d).length ? 'dot open' : 'dot off')
  // Kafelki posiłków: przy „A+B” dwie kolumny (kolumna = osoba, wiersz = posiłek), przy jednej osobie siatka 2×2.
  // Gdy domowników jeszcze nie ma (gospodarstwo się ładuje) — kafelki samych wspólnych posiłków.
  const tileOwners = ringOwners.length ? ringOwners : [owners[0]]
  const tiles = MEALS.flatMap((meal) => tileOwners.map((owner) => ({ meal, owner })))

  function addMeal(mealId, owner) {
    setNewOwner(owner.id)
    navigate(`plan/${date}/${mealId}/nowy`)
  }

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

  const title = formatDay(day)

  return (
    <>
      <header className="plan-head">
        <div>
          <h1 className="plan-title">{title[0].toUpperCase() + title.slice(1)}</h1>
          <div className="plan-week">
            <button className="icon-btn" aria-label="Poprzedni tydzień" onClick={() => setMonday(addDays(monday, -7))}>
              <Icon name="wstecz" size={18} />
            </button>
            {/* Stała szerokość — strzałki nie skaczą, gdy zmienia się długość napisu */}
            <span className="plan-week-label">{date === today ? 'dziś' : formatWeek(monday)}</span>
            <button className="icon-btn" aria-label="Następny tydzień" onClick={() => setMonday(addDays(monday, 7))}>
              <Icon name="dalej" size={18} />
            </button>
            {date !== today && (
              <button className="chip-btn" onClick={goToday}>
                Dziś
              </button>
            )}
          </div>
        </div>
        {/* Wybór widoku: jedna osoba (kółko z inicjałem) albo obie naraz („A+B”) */}
        <div className="avatars" role="group" aria-label="Czyj plan">
          {members.map((o) => (
            <button
              key={o.id}
              className="avatar-btn"
              style={{ '--c': o.color }}
              aria-pressed={filter === o.id}
              aria-label={`Plan: ${o.nazwa}`}
              onClick={() => setFilter(o.id)}
            >
              {o.nazwa[0]}
            </button>
          ))}
          {members.length > 1 && (
            <button
              className="avatar-btn both"
              style={{ '--c': owners[0].fill }}
              aria-pressed={filter === 'wszyscy'}
              aria-label="Plan: obie osoby"
              onClick={() => setFilter('wszyscy')}
            >
              {members.map((o) => o.nazwa[0]).join('+')}
            </button>
          )}
        </div>
      </header>

      {/* Pasek tygodnia: stuknij dzień. Kropka: brak = nic, pusta = coś zaplanowane, pełna = cały dzień */}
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
              <i className={dotClass(dString)} />
            </button>
          )
        })}
      </div>

      <div
        onTouchStart={(e) => (touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
        onTouchEnd={handleTouchEnd}
      >
        {ringOwners.length > 0 && (
          <div className={`card${ringOwners.length > 1 ? ' nutrition-pair' : ''}`}>
            {ringOwners.map((o) => (
              <DayNutrition
                key={o.id}
                owner={o}
                totals={totalsOf(o)}
                goal={household?.cele?.[o.id]}
                compact={ringOwners.length > 1}
              />
            ))}
          </div>
        )}

        {toAdd.length > 0 && (
          <button className="btn add-all-btn" onClick={addAllToShopping}>
            <Icon name="lista" size={18} /> Dodaj wszystko do listy ({toAdd.length})
          </button>
        )}

        {shoppingCount > 0 && (
          <button className="shopping-cta" onClick={() => navigate('lista')}>
            <span>
              <Icon name="lista" size={20} /> {shoppingCount} do zakupów w tym tygodniu
            </span>
            <b>Lista →</b>
          </button>
        )}

        {entries === null && <p>Ładowanie planu…</p>}
        {entries && (
          // key={date} = nowy dzień rysuje się od nowa, więc animacja wjazdu odpala za każdym razem
          <div key={date} className="day-in meal-grid" style={{ '--dir': slide.dir }}>
          {tiles.map(({ meal, owner }) => {
            // Posiłki tej osoby: jej własne i wspólne (wspólny jest w kolumnach obu osób)
            const mealEntries = entriesOf(owner).filter((e) => e.posilek === meal.id)
            const kcal = sumMacros(mealEntries.map((e) => recipeOf(e.przepisId))).kcal
            return (
              <section key={`${meal.id}-${owner.id}`} className="card meal-tile" style={{ '--c': owner.color }}>
                <div className="meal-tile-head">
                  <h2>
                    <span aria-hidden="true">{meal.ikona}</span> {meal.nazwa}
                  </h2>
                  <button
                    className="round-add small"
                    aria-label={`Dodaj ${meal.biernik}: ${owner.nazwa}`}
                    onClick={() => addMeal(meal.id, owner)}
                  >
                    +
                  </button>
                </div>
                {kcal > 0 && <p className="meal-tile-kcal">{formatNumber(kcal, 0)} kcal</p>}
                {mealEntries.map((entry) => {
                  const recipe = recipeOf(entry.przepisId)
                  return (
                    <div key={entry.id} className={`tile-dish${entry.kupione ? ' bought' : ''}`}>
                      <button
                        className="tile-dish-main"
                        aria-label={recipeName(entry.przepisId)}
                        onClick={() => navigate(`plan/${date}/${meal.id}/${entry.id}`)}
                      >
                        <span className="dish-tile small" style={{ background: recipeTile(recipe) }} aria-hidden="true">
                          {recipeEmoji(recipe)}
                        </span>
                        <span className="tile-dish-name">{recipeName(entry.przepisId)}</span>
                        {entry.dlaKogo === 'wspolne' && (
                          <small>
                            <i className="who-dot" style={{ background: owners[0].stripe }} /> wspólne
                          </small>
                        )}
                      </button>
                      {/* Trzy stany: ✓ kupione → kartka „na liście” → koszyk (zaznaczony albo nie) */}
                      {entry.kupione ? (
                        <span className="bought-mark" aria-label="Kupione">
                          ✓
                        </span>
                      ) : entry.listaId ? (
                        <button className="on-list-mark" aria-label="Na liście zakupów — otwórz listę" onClick={() => navigate(`lista/${entry.listaId}`)}>
                          <Icon name="naLiscie" size={18} />
                        </button>
                      ) : (
                        <button
                          className="cart-toggle"
                          aria-pressed={entry.doZakupow}
                          aria-label={entry.doZakupow ? 'Do zakupów — odznacz' : 'Dodaj do zakupów'}
                          onClick={() => toggleShopping(entry)}
                        >
                          <Icon name="lista" size={18} />
                        </button>
                      )}
                    </div>
                  )
                })}
              </section>
            )
          })}
          </div>
        )}
      </div>
      {sheet}
    </>
  )
}
