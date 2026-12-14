import { useState } from 'react'
import { collection, doc, serverTimestamp, writeBatch } from 'firebase/firestore'
import { db } from '../lib/firebase.js'
import { showError } from '../lib/komunikaty.js'
import { buildShoppingItems, formatSources, listName } from '../lib/lista.js'
import Amount from './Amount.jsx'
import { portionsLabel, recipeEmoji, recipeTile } from '../lib/plan.js'
import { navigate } from '../lib/nawigacja.js'
import BackButton from './BackButton.jsx'

// Tworzenie listy z posiłków w koszyku (entries — wczytuje ListPage): nazwa, podgląd, „mam w domu”, zapis.
// onCreated(id) — co zrobić po utworzeniu (np. przejść do nowej listy); onBack — przycisk „Cofnij”.
export default function ListCreator({ householdId, entries, recipes, products, onCreated, onBack }) {
  // Pozycje odhaczone jako „mam w domu” (klucz: produktId|jednostka) — nie trafią na listę
  const [haveAtHome, setHaveAtHome] = useState(new Set())
  // Nazwa wpisana przez Was; null = podpowiedź z dat posiłków
  const [name, setName] = useState(null)

  if (entries.length === 0) {
    return (
      <>
        {onBack && <BackButton onClick={onBack} />}
        <h1>Lista zakupów</h1>
        <div className="empty">
          <p className="empty-title">Zaplanuj, co jecie</p>
          <p className="sub">Lista powstaje z posiłków zaznaczonych w planie jako „do zakupów”.</p>
          <button className="btn btn-primary" onClick={() => navigate('plan')}>
            Przejdź do planu
          </button>
        </div>
      </>
    )
  }

  const { items, warnings } = buildShoppingItems(entries, recipes, products)
  const keyOf = (item) => `${item.produktId}|${item.jednostka}`
  const toBuy = items.filter((item) => !haveAtHome.has(keyOf(item)))

  function toggleHome(item) {
    const next = new Set(haveAtHome)
    if (next.has(keyOf(item))) next.delete(keyOf(item))
    else next.add(keyOf(item))
    setHaveAtHome(next)
  }

  function handleCreate() {
    // Jeden „batch”: lista, jej pozycje i oznaczenie posiłków „na liście” — wszystko albo nic.
    // „kupione” (✓ na planie) posiłek dostaje dopiero, gdy na liście odhaczycie wszystkie jego składniki.
    const householdRef = doc(db, 'gospodarstwa', householdId)
    const listRef = doc(collection(householdRef, 'listy'))
    const batch = writeBatch(db)
    batch.set(listRef, {
      nazwa: name?.trim() || listName(entries),
      utworzono: serverTimestamp(), // czas serwera, a nie telefonu
      status: 'aktywna',
      sortowanie: 'trasa',
    })
    for (const item of toBuy) {
      batch.set(doc(collection(listRef, 'pozycje')), { ...item, kupione: false, kupilKto: null, reczna: false })
    }
    for (const entry of entries) {
      batch.update(doc(householdRef, 'plan', entry.id), { listaId: listRef.id })
    }
    batch.commit().catch(showError('Nie udało się utworzyć listy'))
    // Zapis idzie w tle (działa też offline) — nie czekamy na serwer
    onCreated?.(listRef.id)
  }

  // Produkty, które zwykle są w domu („masz w domu?”), osobno u góry — reszta pod spodem
  const toCheck = items.filter((item) => item.wDomu)
  const rest = items.filter((item) => !item.wDomu)

  function renderItem(item) {
    const have = haveAtHome.has(keyOf(item))
    return (
      <div key={keyOf(item)} className={`row item${have ? ' ok' : ''}`}>
        <span className="row-main">
          <span className="item-name">{item.nazwa}</span>
          <small>{formatSources(item.zrodla)}</small>
        </span>
        <Amount item={item} product={products[item.produktId]} />
        <button className="btn btn-small have-btn" aria-pressed={have} onClick={() => toggleHome(item)}>
          Mam
        </button>
      </div>
    )
  }

  // Dania, z których powstaje lista: każde danie raz, z sumą kupowanych porcji.
  // Pojedynczy dzień kupuje tyle porcji, ile osób; gotowanie na kilka dni — porcje gotowania (liczone raz).
  const shown = new Set()
  const portionsByRecipe = new Map()
  for (const e of entries) {
    if (e.gotowanieId) {
      if (shown.has(e.gotowanieId)) continue
      shown.add(e.gotowanieId)
    }
    const portions = e.gotowanieId ? e.porcjeGotowania : e.osoby
    portionsByRecipe.set(e.przepisId, (portionsByRecipe.get(e.przepisId) ?? 0) + portions)
  }
  const meals = [...portionsByRecipe]
    .map(([przepisId, porcje]) => ({ przepisId, porcje, nazwa: recipes[przepisId]?.nazwa ?? '(usunięty przepis)' }))
    .sort((a, b) => a.nazwa.localeCompare(b.nazwa, 'pl'))

  return (
    <>
      {onBack && <BackButton onClick={onBack} />}
      <h1>Nowa lista</h1>
      <label className="field">
        Nazwa listy
        <input
          className="input"
          value={name ?? listName(entries)}
          onChange={(e) => setName(e.target.value)}
          onFocus={(e) => e.target.select()}
        />
      </label>

      <p className="field-label">Z posiłków ({meals.length})</p>
      <div className="card">
        {meals.map((meal) => (
          <div key={meal.przepisId} className="row">
            <span className="dish-tile small" style={{ background: recipeTile({ id: meal.przepisId }) }} aria-hidden="true">
              {recipeEmoji(recipes[meal.przepisId])}
            </span>
            <span className="row-main">{meal.nazwa}</span>
            <span className="meal-portions">{portionsLabel(meal.porcje)}</span>
          </div>
        ))}
      </div>
      {warnings.map((w) => (
        <p key={w} className="warning">
          {w}
        </p>
      ))}

      <p className="sub" style={{ marginTop: 16 }}>
        Masz coś z tego? Stuknij „Mam” — nie trafi na listę.
      </p>

      {toCheck.length > 0 && (
        <section className="card shop-group">
          <h2 className="shop-group-head">
            <span className="group-tile" style={{ '--c': '#c98a2e' }} aria-hidden="true">
              🏠
            </span>
            <span className="shop-group-name">Sprawdź, czy masz w domu</span>
            <span className="shop-group-count">{toCheck.length}</span>
          </h2>
          {toCheck.map(renderItem)}
        </section>
      )}

      <section className="card shop-group">
        <h2 className="shop-group-head">
          <span className="group-tile" style={{ '--c': '#3f9b4f' }} aria-hidden="true">
            🛒
          </span>
          <span className="shop-group-name">Do kupienia</span>
          <span className="shop-group-count">{rest.length}</span>
        </h2>
        {rest.map(renderItem)}
      </section>

      <p className="sub" style={{ marginTop: 12 }}>
        Posiłki zostaną oznaczone w planie jako „na liście”.
      </p>

      {/* Przycisk przyklejony nad dolnym menu */}
      <div className="action-bar above-nav">
        <button className="btn btn-primary" onClick={handleCreate} disabled={toBuy.length === 0}>
          Utwórz listę ({toBuy.length})
        </button>
      </div>
      <div className="quick-add-space" />
    </>
  )
}
