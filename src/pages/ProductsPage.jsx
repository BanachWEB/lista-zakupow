import { useEffect, useState } from 'react'
import { collection, doc, onSnapshot } from 'firebase/firestore'
import { db } from '../lib/firebase.js'
import { categoryName, normalizeText } from '../lib/produkty.js'
import ProductForm from '../components/ProductForm.jsx'
import { goBack, navigate, useRoute } from '../lib/nawigacja.js'

export default function ProductsPage({ householdId }) {
  const [products, setProducts] = useState(null)
  const [sections, setSections] = useState([])
  const [search, setSearch] = useState('')
  const [onlyUnconfirmed, setOnlyUnconfirmed] = useState(false)
  // #/produkty = lista, #/produkty/<id> = edycja produktu
  const [, editingId] = useRoute()
  const [error, setError] = useState(null)

  useEffect(() => {
    const householdRef = doc(db, 'gospodarstwa', householdId)
    // Trasa sklepu (kolejność sekcji) jest w dokumencie gospodarstwa
    const stopHousehold = onSnapshot(
      householdRef,
      (snapshot) => setSections(snapshot.data().sklep.sekcje),
      (e) => setError(e.message),
    )
    const stopProducts = onSnapshot(
      collection(householdRef, 'produkty'),
      (snapshot) => setProducts(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (e) => setError(e.message),
    )
    return () => {
      stopHousehold()
      stopProducts()
    }
  }, [householdId])

  if (error) return <p>Błąd: {error}</p>
  if (products === null) return <p>Ładowanie produktów…</p>

  const editing = products.find((p) => p.id === editingId)
  if (editing) {
    return (
      <ProductForm
        product={editing}
        sections={sections}
        householdId={householdId}
        onClose={() => goBack('produkty')}
      />
    )
  }

  const unconfirmedCount = products.filter((p) => p.niepotwierdzone).length
  const query = normalizeText(search.trim())
  const visible = products
    .filter((p) => !onlyUnconfirmed || p.niepotwierdzone)
    .filter((p) => !query || normalizeText(p.nazwa).includes(query))
    .sort((a, b) => a.nazwa.localeCompare(b.nazwa, 'pl'))

  // Grupy według trasy w sklepie; produkty z nieznaną sekcją na końcu
  const groups = sections.map((s) => ({ ...s, items: visible.filter((p) => p.sekcja === s.id) }))
  const knownIds = new Set(sections.map((s) => s.id))
  groups.push({ id: '?', nazwa: 'Bez sekcji', items: visible.filter((p) => !knownIds.has(p.sekcja)) })

  return (
    <>
      <button className="btn" onClick={() => goBack('wiecej')}>
        ← Więcej
      </button>
      <h1 style={{ marginTop: 16 }}>Produkty</h1>
      <p className="sub">
        {products.length} w bazie · {unconfirmedCount} z miejscem do sprawdzenia
      </p>
      <div className="toolbar">
        <input
          type="search"
          className="input"
          placeholder="Szukaj produktu…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button className="btn" aria-pressed={onlyUnconfirmed} onClick={() => setOnlyUnconfirmed(!onlyUnconfirmed)}>
          Tylko do sprawdzenia
        </button>
      </div>

      {visible.length === 0 && <p className="sub">Nic nie pasuje.</p>}
      {groups
        .filter((g) => g.items.length > 0)
        .map((group) => (
          <section key={group.id}>
            <h2 className="group-title">{group.nazwa}</h2>
            <div className="card">
              {group.items.map((product) => (
                <button key={product.id} className="row" onClick={() => navigate(`produkty/${product.id}`)}>
                  <span className="row-main">
                    {product.nazwa}
                    <small>
                      {categoryName(product.kategoria)}
                      {product.wDomu && ' · masz w domu?'}
                      {product.niekupowany && ' · nie kupujemy'}
                    </small>
                  </span>
                  {product.niepotwierdzone && <span className="badge">do sprawdzenia</span>}
                </button>
              ))}
            </div>
          </section>
        ))}
    </>
  )
}
