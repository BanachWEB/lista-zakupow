import { useEffect, useState } from 'react'
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import { db } from '../lib/firebase.js'
import { showError, showMessage } from '../lib/komunikaty.js'
import { CATEGORIES } from '../lib/produkty.js'
import { GROUP_COLORS, formatSources, groupEmoji } from '../lib/lista.js'
import Amount from './Amount.jsx'
import QuickAddBar from './QuickAddBar.jsx'
import BackButton from './BackButton.jsx'
import FinishListSheet from './FinishListSheet.jsx'

const SORTINGS = [
  { id: 'trasa', nazwa: 'Trasa' },
  { id: 'tematycznie', nazwa: 'Tematycznie' },
  { id: 'przepisy', nazwa: 'Przepisy' },
]

const byName = (a, b) => a.nazwa.localeCompare(b.nazwa, 'pl')

// Grupy według trasy (sekcje sklepu) albo tematycznie (kategorie); nieznane na końcu jako „Inne”
function groupsByField(items, sorting, sections) {
  const byRoute = sorting === 'trasa'
  const groupDefs = byRoute ? sections : CATEGORIES
  const groupOf = (item) => (byRoute ? item.sekcja : item.kategoria)
  const knownIds = new Set(groupDefs.map((g) => g.id))
  return [...groupDefs, { id: null, nazwa: 'Inne' }].map((group, index) => ({
    ...group,
    color: GROUP_COLORS[index % GROUP_COLORS.length],
    items: items
      .filter((item) => (group.id === null ? !knownIds.has(groupOf(item)) : groupOf(item) === group.id))
      .sort(byName),
  }))
}

// Grupy według przepisów: jedna grupa na danie (po skrócie z listy), pozycje dopisane ręcznie na końcu.
// Produkt do kilku dań jest w każdej z tych grup, z ilością dla tego dania; odhaczenie dotyczy wszystkich.
function groupsByRecipe(items) {
  const names = [...new Set(items.flatMap((i) => (i.zrodla ?? []).map((s) => s.skrot)))].sort((a, b) =>
    a.localeCompare(b, 'pl'),
  )
  const recipeGroups = names.map((skrot, index) => ({
    id: `przepis-${skrot}`,
    nazwa: skrot[0].toUpperCase() + skrot.slice(1),
    emoji: '🍲',
    color: GROUP_COLORS[index % GROUP_COLORS.length],
    items: items.filter((i) => i.zrodla?.some((s) => s.skrot === skrot)).sort(byName),
    source: (item) => item.zrodla.find((s) => s.skrot === skrot),
  }))
  const extra = {
    id: 'dopisane',
    nazwa: 'Dopisane',
    emoji: '✍️',
    color: GROUP_COLORS[names.length % GROUP_COLORS.length],
    items: items.filter((i) => !i.zrodla?.length).sort(byName),
  }
  return [...recipeGroups, extra]
}

// Czy ta część pozycji (źródło) jest do dania z tego posiłku planu.
// Starsze listy nie mają przepisId w źródłach — wtedy dopasowanie po skrócie dania.
function isFromMeal(source, meal, recipes) {
  return source.przepisId ? source.przepisId === meal.przepisId : source.skrot === recipes[meal.przepisId]?.skrot
}

// Lista w sklepie: odhaczanie na żywo na obu telefonach, sortowanie trasa/tematycznie/przepisy, „Kupione” na dole.
// onBack — przycisk „Cofnij” u góry (powrót do spisu list); otherLists — pozostałe otwarte listy
export default function ShoppingList({
  householdId,
  list,
  otherLists,
  sections,
  people,
  products,
  recipes,
  userId,
  onBack,
}) {
  const [items, setItems] = useState(null)
  const [meals, setMeals] = useState(null)
  // Panel „Zakończ zakupy”, gdy coś zostało nieodhaczone
  const [finishing, setFinishing] = useState(false)
  const [hideBought, setHideBought] = useState(false)
  const [error, setError] = useState(null)

  const listRef = doc(db, 'gospodarstwa', householdId, 'listy', list.id)

  useEffect(() => {
    // Każda pozycja to osobny dokument — dwa telefony odhaczające naraz nie nadpisują sobie zmian
    return onSnapshot(
      collection(db, 'gospodarstwa', householdId, 'listy', list.id, 'pozycje'),
      (snapshot) => setItems(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (e) => setError(e.message),
    )
  }, [householdId, list.id])

  // Posiłki z planu, z których powstała ta lista
  useEffect(() => {
    return onSnapshot(
      query(collection(db, 'gospodarstwa', householdId, 'plan'), where('listaId', '==', list.id)),
      (snapshot) => setMeals(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (e) => setError(e.message),
    )
  }, [householdId, list.id])

  // ✓ na planie: posiłek jest „kupiony”, gdy na tej liście odhaczono wszystkie składniki jego dania.
  // Po każdej zmianie listy (odhaczenie, cofnięcie, usunięcie pozycji) wyrównujemy plan — zapis tylko tam,
  // gdzie stan się różni, więc dwa telefony z otwartą listą nie przeszkadzają sobie.
  useEffect(() => {
    // Czekamy też na przepisy — bez nich starsze listy wyglądałyby na „wszystko kupione”
    if (!items || !meals || !Object.keys(recipes).length) return
    const changed = meals.filter((meal) => {
      const mealItems = items.filter((item) => item.zrodla?.some((source) => isFromMeal(source, meal, recipes)))
      return mealItems.every((item) => item.kupione) !== meal.kupione
    })
    if (!changed.length) return
    const batch = writeBatch(db)
    changed.forEach((meal) =>
      batch.update(doc(db, 'gospodarstwa', householdId, 'plan', meal.id), { kupione: !meal.kupione }),
    )
    batch.commit().catch(showError())
  }, [items, meals, recipes, householdId])

  if (error) return <p>Błąd: {error}</p>
  if (items === null) return <p>Ładowanie listy…</p>

  const saveError = showError()
  const itemRef = (item) => doc(listRef, 'pozycje', item.id)

  function setBought(item, kupione) {
    updateDoc(itemRef(item), { kupione, kupilKto: kupione ? userId : null }).catch(saveError)
  }

  function toggleItem(item) {
    const kupione = !item.kupione
    setBought(item, kupione)
    // Odhaczona pozycja od razu spada na dół — gdy to pomyłka, można ją jednym stuknięciem cofnąć
    if (kupione) showMessage(`Odhaczono: ${item.nazwa}`, { undo: () => setBought(item, false) })
  }

  function deleteItem(item) {
    const { id, ...data } = item
    deleteDoc(itemRef(item)).catch(saveError)
    // Cofnięcie = zapis tej samej pozycji pod tym samym id
    showMessage(`Usunięto: ${item.nazwa}`, { undo: () => setDoc(doc(listRef, 'pozycje', id), data).catch(saveError) })
  }

  const planDoc = (id) => doc(db, 'gospodarstwa', householdId, 'plan', id)
  const missing = items.filter((i) => !i.kupione)

  // Zakończenie listy. allBought = false → „Nie kupujemy”: brakujące rzeczy zostają nieodhaczone
  // na zamkniętej liście, a wszystkie jej posiłki dostają ✓ (zakupy do nich są zamknięte).
  function finishList(allBought) {
    setFinishing(false)
    const batch = writeBatch(db)
    batch.update(listRef, { status: 'zakonczona' })
    if (!allBought) meals?.forEach((meal) => batch.update(planDoc(meal.id), { kupione: true }))
    batch.commit().catch(saveError)
    // Zamiast pytania — „Cofnij” przywraca listę (zakończona zostaje w bazie, więc nic nie ginie);
    // ✓ posiłków wyrówna się sam, gdy lista znów będzie otwarta
    showMessage(allBought ? 'Zakupy zakończone' : 'Zakończono zakupy bez brakujących rzeczy', {
      undo: () => updateDoc(listRef, { status: 'aktywna' }).catch(saveError),
    })
  }

  function startFinish() {
    if (missing.length) setFinishing(true)
    else finishList(true)
  }

  // „Dokupię później”: nieodhaczone pozycje przechodzą na inną otwartą listę (target) albo na nową
  // („Do dokupienia”, gdy target = null), a z nimi posiłki, do których należą — te dostaną ✓ dopiero tam.
  // Posiłki, którym niczego nie brakuje, dostają ✓ od razu. Ta lista zostaje zakończona.
  async function moveMissing(target) {
    setFinishing(false)
    try {
      const listsRef = collection(db, 'gospodarstwa', householdId, 'listy')
      const targetRef = target ? doc(listsRef, target.id) : doc(listsRef)
      const targetName = target?.nazwa ?? 'Do dokupienia'
      const targetItems = target
        ? (await getDocs(collection(targetRef, 'pozycje'))).docs.map((d) => ({ id: d.id, ...d.data() }))
        : []

      const batch = writeBatch(db)
      if (!target) {
        batch.set(targetRef, {
          nazwa: targetName,
          utworzono: serverTimestamp(),
          status: 'aktywna',
          sortowanie: list.sortowanie ?? 'trasa',
        })
      }
      // Pozycje tamtej listy, do których coś dopisujemy. Sumujemy najpierw tutaj, a zapisujemy na końcu —
      // dwie brakujące pozycje tego samego produktu (np. z przepisu i dopisana ręcznie) dodają się obie,
      // zamiast druga nadpisać pierwszą.
      const merged = new Map()
      for (const item of missing) {
        const { id, ...data } = item
        // Ten sam produkt jest już na tamtej liście (niekupiony) → jedna pozycja z sumą, a nie dwie
        const same =
          item.produktId &&
          item.ilosc != null &&
          targetItems.find(
            (t) => !t.kupione && t.produktId === item.produktId && t.jednostka === item.jednostka && t.ilosc != null,
          )
        if (same) {
          const sum = merged.get(same.id) ?? { ilosc: same.ilosc, zrodla: same.zrodla ?? [] }
          merged.set(same.id, { ilosc: sum.ilosc + item.ilosc, zrodla: [...sum.zrodla, ...(item.zrodla ?? [])] })
        } else {
          batch.set(doc(collection(targetRef, 'pozycje')), { ...data, kupione: false, kupilKto: null })
        }
        batch.delete(doc(listRef, 'pozycje', id))
      }
      merged.forEach((changes, targetId) => batch.update(doc(targetRef, 'pozycje', targetId), changes))
      for (const meal of meals ?? []) {
        const waiting = missing.some((item) => item.zrodla?.some((source) => isFromMeal(source, meal, recipes)))
        batch.update(planDoc(meal.id), waiting ? { listaId: targetRef.id, kupione: false } : { kupione: true })
      }
      batch.update(listRef, { status: 'zakonczona' })
      await batch.commit()
      showMessage(`Przeniesiono na „${targetName}”: ${missing.length}`)
    } catch (e) {
      saveError(e)
    }
  }

  // Usunięcie listy (np. utworzonej przez pomyłkę): znika z pozycjami, jej posiłki wracają do koszyka.
  // „Cofnij” odtwarza wszystko z tego, co mamy na ekranie.
  function deleteList() {
    const mealsNow = meals ?? []
    const batch = writeBatch(db)
    items.forEach((item) => batch.delete(itemRef(item)))
    mealsNow.forEach((meal) => batch.update(planDoc(meal.id), { listaId: null, kupione: false }))
    batch.delete(listRef)
    batch.commit().catch(saveError)

    const { id: _id, ...listData } = list
    showMessage(`Usunięto listę: ${list.nazwa}`, {
      undo: () => {
        const restore = writeBatch(db)
        restore.set(listRef, listData)
        items.forEach(({ id, ...data }) => restore.set(doc(listRef, 'pozycje', id), data))
        mealsNow.forEach((meal) => restore.update(planDoc(meal.id), { listaId: list.id, kupione: meal.kupione }))
        restore.commit().catch(saveError)
      },
    })
  }

  // Sortowanie: 'trasa' (kolejność sekcji), 'tematycznie' (kategorie) albo 'przepisy' (danie, do którego kupujesz)
  const sorting = list.sortowanie ?? 'trasa'
  const groups = sorting === 'przepisy' ? groupsByRecipe(items) : groupsByField(items, sorting, sections)

  const boughtCount = items.filter((i) => i.kupione).length
  // Kupione — każda pozycja raz (przy przepisach ta sama pozycja bywa w kilku grupach)
  const bought = items.filter((i) => i.kupione).sort((a, b) => a.nazwa.localeCompare(b.nazwa, 'pl'))
  const allBought = items.length > 0 && boughtCount === items.length

  // source — przy sortowaniu według przepisów: ile tej pozycji idzie do dania z grupy
  function renderItem(item, source = null) {
    // Przy przepisach podpis mówi tylko, do jakich innych dań też idzie ten produkt
    const others = source ? item.zrodla.filter((s) => s.skrot !== source.skrot).map((s) => s.skrot) : []
    const subtitle = source
      ? others.length > 0 && `też: ${others.join(', ')}`
      : item.reczna
        ? 'dopisane'
        : formatSources(item.zrodla)
    const boughtBy = item.kupione && item.kupilKto && `kupił(a): ${people[item.kupilKto] ?? '?'}`
    return (
      <label key={item.id} className={`row item${item.kupione ? ' ok' : ''}`}>
        <input type="checkbox" checked={item.kupione} onChange={() => toggleItem(item)} />
        <span className="row-main">
          <span className="item-name">{item.nazwa}</span>
          {(subtitle || boughtBy) && <small>{[subtitle, boughtBy].filter(Boolean).join(' · ')}</small>}
        </span>
        <Amount
          item={source ? { ...item, ilosc: source.ilosc } : item}
          product={products[item.produktId]}
          homeHint={item.wDomu && !item.kupione}
        />
        {item.reczna && (
          <button
            type="button"
            className="btn btn-small btn-icon"
            aria-label={`Usuń ${item.nazwa}`}
            onClick={(e) => {
              e.preventDefault() // żeby kliknięcie nie odhaczyło pozycji
              deleteItem(item)
            }}
          >
            ✕
          </button>
        )}
      </label>
    )
  }

  return (
    <>
      {onBack && <BackButton onClick={onBack} />}
      <h1>{list.nazwa}</h1>

      <div className="bar">
        <div className="prog">
          <span>Kupione</span>
          <span>
            <b>{boughtCount}</b> / {items.length}
          </span>
        </div>
        <div className="track">
          <div className="fill" style={{ width: `${items.length ? (boughtCount / items.length) * 100 : 0}%` }} />
        </div>
        <div className="tools">
          {/* Jeden przełącznik z dwiema częściami — wybór zapisuje się w liście (widzą go oba telefony) */}
          <div className="switch" role="group" aria-label="Sortowanie">
            {SORTINGS.map((s) => (
              <button
                key={s.id}
                aria-pressed={sorting === s.id}
                onClick={() => updateDoc(listRef, { sortowanie: s.id }).catch(saveError)}
              >
                {s.nazwa}
              </button>
            ))}
          </div>
          {boughtCount > 0 && (
            <button className="btn btn-small" aria-pressed={hideBought} onClick={() => setHideBought(!hideBought)}>
              {hideBought ? 'Pokaż kupione' : 'Ukryj kupione'}
            </button>
          )}
        </div>
      </div>

      {allBought && (
        <div className="done-box">
          <p>Wszystko kupione 🎉</p>
          <button className="btn btn-primary" onClick={startFinish}>
            Zakończ zakupy
          </button>
        </div>
      )}

      {/* Każda sekcja sklepu (albo kategoria) w osobnej karcie z emoji */}
      {groups.map((group) => {
        const open = group.items.filter((i) => !i.kupione)
        if (!open.length) return null
        return (
          <section key={group.id ?? 'inne'} className="card shop-group">
            <h2 className="shop-group-head">
              <span className="group-tile" style={{ '--c': group.color }} aria-hidden="true">
                {group.emoji ?? groupEmoji(group.id ?? 'inne')}
              </span>
              <span className="shop-group-name">{group.nazwa}</span>
              <span className="shop-group-count">{open.length}</span>
            </h2>
            {open.map((item) => renderItem(item, group.source?.(item)))}
          </section>
        )
      })}
      {boughtCount > 0 && !hideBought && (
        <section className="card shop-group bought-group">
          <h2 className="shop-group-head">
            <span className="group-tile done" aria-hidden="true">
              ✓
            </span>
            <span className="shop-group-name">Kupione</span>
            <span className="shop-group-count">{boughtCount}</span>
          </h2>
          {bought.map((item) => renderItem(item))}
        </section>
      )}
      {items.length === 0 && <p className="sub">Lista jest pusta — dopisz coś poniżej.</p>}

      {!allBought && (
        <button className="btn finish-link" onClick={startFinish}>
          Zakończ zakupy
        </button>
      )}
      <button className="btn finish-link delete-list-link" onClick={deleteList}>
        Usuń listę
      </button>

      {finishing && (
        <FinishListSheet
          missing={missing}
          otherLists={otherLists ?? []}
          onMove={moveMissing}
          onSkip={() => finishList(false)}
          onClose={() => setFinishing(false)}
        />
      )}

      {/* Miejsce na pasek dopisywania, żeby nie zasłaniał końca listy */}
      <div className="quick-add-space" />
      <QuickAddBar listRef={listRef} products={products} />
    </>
  )
}
