import { useCallback, useEffect, useState } from 'react'
import { collection, deleteDoc, doc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore'
import { db } from '../lib/firebase.js'
import { CATEGORIES } from '../lib/produkty.js'
import { GROUP_COLORS, formatAmount, formatSources, groupEmoji } from '../lib/lista.js'
import QuickAddBar from './QuickAddBar.jsx'
import Toast from './Toast.jsx'

// Lista w sklepie: odhaczanie na żywo na obu telefonach, sortowanie trasa/tematycznie, „Kupione” na dole.
export default function ShoppingList({ householdId, list, sections, people, products, userId }) {
  const [items, setItems] = useState(null)
  const [hideBought, setHideBought] = useState(false)
  // Komunikat z „Cofnij”: { id, message, undo } — id odróżnia kolejne komunikaty (każdy liczy czas od nowa)
  const [toast, setToast] = useState(null)
  const [error, setError] = useState(null)
  const closeToast = useCallback(() => setToast(null), [])

  const listRef = doc(db, 'gospodarstwa', householdId, 'listy', list.id)

  useEffect(() => {
    // Każda pozycja to osobny dokument — dwa telefony odhaczające naraz nie nadpisują sobie zmian
    return onSnapshot(
      collection(db, 'gospodarstwa', householdId, 'listy', list.id, 'pozycje'),
      (snapshot) => setItems(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (e) => setError(e.message),
    )
  }, [householdId, list.id])

  if (error) return <p>Błąd: {error}</p>
  if (items === null) return <p>Ładowanie listy…</p>

  const showError = (e) => alert('Nie udało się zapisać: ' + e.message)
  const itemRef = (item) => doc(listRef, 'pozycje', item.id)
  const showToast = (message, undo) => setToast({ id: Date.now(), message, undo })

  function setBought(item, kupione) {
    updateDoc(itemRef(item), { kupione, kupilKto: kupione ? userId : null }).catch(showError)
  }

  function toggleItem(item) {
    const kupione = !item.kupione
    setBought(item, kupione)
    // Odhaczona pozycja od razu spada na dół — gdy to pomyłka, można ją jednym stuknięciem cofnąć
    if (kupione) showToast(`Odhaczono: ${item.nazwa}`, () => setBought(item, false))
  }

  function deleteItem(item) {
    const { id, ...data } = item
    deleteDoc(itemRef(item)).catch(showError)
    // Cofnięcie = zapis tej samej pozycji pod tym samym id
    showToast(`Usunięto: ${item.nazwa}`, () => setDoc(doc(listRef, 'pozycje', id), data).catch(showError))
  }

  function finishList(allBought) {
    if (!allBought && !confirm('Nie wszystko jest kupione. Zakończyć zakupy? Lista zniknie z ekranu (zostanie w bazie).')) return
    updateDoc(listRef, { status: 'zakonczona' }).catch(showError)
  }

  // Grupy: według trasy (kolejność sekcji) albo tematycznie (kategorie); nieznane na końcu jako „Inne”
  const byRoute = list.sortowanie !== 'tematycznie'
  const groupDefs = byRoute ? sections : CATEGORIES
  const groupOf = (item) => (byRoute ? item.sekcja : item.kategoria)
  const knownIds = new Set(groupDefs.map((g) => g.id))
  const groups = [...groupDefs, { id: null, nazwa: 'Inne' }].map((group, index) => ({
    ...group,
    color: GROUP_COLORS[index % GROUP_COLORS.length],
    items: items
      .filter((item) => (group.id === null ? !knownIds.has(groupOf(item)) : groupOf(item) === group.id))
      .sort((a, b) => a.nazwa.localeCompare(b.nazwa, 'pl')),
  }))

  const boughtCount = items.filter((i) => i.kupione).length
  const bought = groups.flatMap((g) => g.items.filter((i) => i.kupione))
  const allBought = items.length > 0 && boughtCount === items.length

  function renderItem(item) {
    return (
      <label key={item.id} className={`row item${item.kupione ? ' ok' : ''}`}>
        <input type="checkbox" checked={item.kupione} onChange={() => toggleItem(item)} />
        <span className="row-main">
          <span className="item-name">{item.nazwa}</span>
          <small>
            {item.reczna ? 'dopisane' : formatSources(item.zrodla)}
            {item.kupione && item.kupilKto && ` · kupił(a): ${people[item.kupilKto] ?? '?'}`}
          </small>
        </span>
        <span className="qty">
          {formatAmount(item.ilosc, item.jednostka)}
          {item.wDomu && !item.kupione && <small>masz w domu?</small>}
        </span>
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
            <button aria-pressed={byRoute} onClick={() => updateDoc(listRef, { sortowanie: 'trasa' }).catch(showError)}>
              Trasa
            </button>
            <button
              aria-pressed={!byRoute}
              onClick={() => updateDoc(listRef, { sortowanie: 'tematycznie' }).catch(showError)}
            >
              Tematycznie
            </button>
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
          <button className="btn btn-primary" onClick={() => finishList(true)}>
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
                {groupEmoji(group.id ?? 'inne')}
              </span>
              <span className="shop-group-name">{group.nazwa}</span>
              <span className="shop-group-count">{open.length}</span>
            </h2>
            {open.map(renderItem)}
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
          {bought.map(renderItem)}
        </section>
      )}
      {items.length === 0 && <p className="sub">Lista jest pusta — dopisz coś poniżej.</p>}

      {!allBought && (
        <button className="btn finish-link" onClick={() => finishList(false)}>
          Zakończ zakupy
        </button>
      )}

      {/* Miejsce na pasek dopisywania, żeby nie zasłaniał końca listy */}
      <div className="quick-add-space" />
      <QuickAddBar listRef={listRef} products={products} />
      {toast && (
        <Toast key={toast.id} message={toast.message} actionLabel="Cofnij" onAction={toast.undo} onClose={closeToast} />
      )}
    </>
  )
}
