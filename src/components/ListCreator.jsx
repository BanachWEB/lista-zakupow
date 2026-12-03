import { useEffect, useState } from 'react'
import { collection, doc, onSnapshot, query, serverTimestamp, where, writeBatch } from 'firebase/firestore'
import { db } from '../lib/firebase.js'
import { buildShoppingItems, formatAmount, formatSources, listName } from '../lib/lista.js'
import { MEALS, peopleLabel, portionsLabel } from '../lib/plan.js'

// Tworzenie listy z posiłków zaznaczonych „do zakupów”: podgląd, odhaczanie „mam w domu”, zapis.
export default function ListCreator({ householdId, recipes, products }) {
  const [entries, setEntries] = useState(null)
  // Pozycje odhaczone jako „mam w domu” (klucz: produktId|jednostka) — nie trafią na listę
  const [haveAtHome, setHaveAtHome] = useState(new Set())
  const [error, setError] = useState(null)

  useEffect(() => {
    // Wszystkie zaznaczone i jeszcze niekupione posiłki, z dowolnego tygodnia
    const planQuery = query(
      collection(db, 'gospodarstwa', householdId, 'plan'),
      where('doZakupow', '==', true),
      where('kupione', '==', false),
    )
    return onSnapshot(
      planQuery,
      (snapshot) => setEntries(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (e) => setError(e.message),
    )
  }, [householdId])

  if (error) return <p>Błąd: {error}</p>
  if (entries === null) return <p>Ładowanie…</p>

  if (entries.length === 0) {
    return (
      <>
        <h1>Lista zakupów</h1>
        <p className="sub">
          Brak posiłków do zakupów. W planie zaznacz „do zakupów” przy posiłkach, z których ma powstać lista.
        </p>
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
    // Jeden „batch”: lista, jej pozycje i oznaczenie posiłków jako kupione — wszystko albo nic
    const householdRef = doc(db, 'gospodarstwa', householdId)
    const listRef = doc(collection(householdRef, 'listy'))
    const batch = writeBatch(db)
    batch.set(listRef, {
      nazwa: listName(entries),
      utworzono: serverTimestamp(), // czas serwera, a nie telefonu
      status: 'aktywna',
      sortowanie: 'trasa',
    })
    for (const item of toBuy) {
      batch.set(doc(collection(listRef, 'pozycje')), { ...item, kupione: false, kupilKto: null, reczna: false })
    }
    for (const entry of entries) {
      batch.update(doc(householdRef, 'plan', entry.id), { kupione: true, listaId: listRef.id })
    }
    batch.commit().catch((e) => alert('Nie udało się utworzyć listy: ' + e.message))
  }

  // Posiłki, z których powstaje lista (gotowanie na kilka dni pokazujemy raz)
  const shown = new Set()
  const meals = entries
    .slice()
    .sort((a, b) => a.data.localeCompare(b.data))
    .filter((e) => !e.gotowanieId || (!shown.has(e.gotowanieId) && shown.add(e.gotowanieId)))

  return (
    <>
      <h1>Nowa lista</h1>
      <p className="sub">{listName(entries)}</p>

      <p className="field-label">Z posiłków ({meals.length})</p>
      <div className="card">
        {meals.map((e) => (
          <div key={e.id} className="row">
            <span className="row-main">
              {recipes[e.przepisId]?.nazwa ?? '(usunięty przepis)'}
              <small>
                {e.data.slice(8)}.{e.data.slice(5, 7)} · {MEALS.find((m) => m.id === e.posilek)?.nazwa} ·{' '}
                {e.gotowanieId ? `gotowanie na ${portionsLabel(e.porcjeGotowania)}` : peopleLabel(e.osoby)}
              </small>
            </span>
          </div>
        ))}
      </div>
      {warnings.map((w) => (
        <p key={w} className="warning">
          {w}
        </p>
      ))}

      <p className="field-label">Odhacz, co masz w domu — nie trafi na listę</p>
      <div className="card">
        {items.map((item) => (
          <label key={keyOf(item)} className={`row item${haveAtHome.has(keyOf(item)) ? ' ok' : ''}`}>
            <input type="checkbox" checked={haveAtHome.has(keyOf(item))} onChange={() => toggleHome(item)} />
            <span className="row-main">
              <span className="item-name">{item.nazwa}</span>
              <small>{formatSources(item.zrodla)}</small>
            </span>
            <span className="qty">
              {formatAmount(item.ilosc, item.jednostka)}
              {item.wDomu && <small>masz w domu?</small>}
            </span>
          </label>
        ))}
      </div>

      <div className="actions">
        <button className="btn btn-primary" onClick={handleCreate} disabled={toBuy.length === 0}>
          Utwórz listę ({toBuy.length})
        </button>
      </div>
      <p className="sub" style={{ marginTop: 8 }}>
        Posiłki zostaną oznaczone w planie jako kupione.
      </p>
    </>
  )
}
