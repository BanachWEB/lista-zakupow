import { useEffect, useState } from 'react'
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore'
import { db } from '../lib/firebase.js'
import { goBack, navigate, useRoute } from '../lib/nawigacja.js'
import Icon from '../components/Icon.jsx'
import ListCreator from '../components/ListCreator.jsx'
import ShoppingList from '../components/ShoppingList.jsx'

// Zakładka Lista. Może być otwartych kilka list naraz (np. na jutro i na piątek).
// #/lista            — spis otwartych list; skróty: brak list → od razu tworzenie,
//                      jedna lista i pusty koszyk → od razu ta lista
// #/lista/nowa       — tworzenie listy z posiłków w koszyku
// #/lista/<id>       — jedna lista (zakończona albo nieznana → spis)
export default function ListPage({ householdId, userId }) {
  const [, routeId] = useRoute()
  const [lists, setLists] = useState(null)
  const [cart, setCart] = useState(null)
  const [household, setHousehold] = useState(null)
  const [recipes, setRecipes] = useState({})
  const [products, setProducts] = useState({})
  const [error, setError] = useState(null)

  useEffect(() => {
    const householdRef = doc(db, 'gospodarstwa', householdId)
    const toMap = (snapshot) => Object.fromEntries(snapshot.docs.map((d) => [d.id, d.data()]))
    const fail = (e) => setError(e.message)
    const stops = [
      onSnapshot(householdRef, (s) => setHousehold(s.data()), fail),
      onSnapshot(collection(householdRef, 'przepisy'), (s) => setRecipes(toMap(s)), fail),
      onSnapshot(collection(householdRef, 'produkty'), (s) => setProducts(toMap(s)), fail),
      onSnapshot(
        query(collection(householdRef, 'listy'), where('status', '==', 'aktywna')),
        (s) => {
          const all = s.docs.map((d) => ({ id: d.id, ...d.data() }))
          // Od najstarszej (świeżo utworzona ma jeszcze pusty czas serwera — na koniec)
          all.sort((a, b) => (a.utworzono?.toMillis?.() ?? Infinity) - (b.utworzono?.toMillis?.() ?? Infinity))
          setLists(all)
        },
        fail,
      ),
      // Koszyk: posiłki zaznaczone do zakupów, których nie ma jeszcze na żadnej liście (z każdego tygodnia)
      onSnapshot(
        query(collection(householdRef, 'plan'), where('doZakupow', '==', true), where('listaId', '==', null)),
        (s) => setCart(s.docs.map((d) => ({ id: d.id, ...d.data() }))),
        fail,
      ),
    ]
    return () => stops.forEach((stop) => stop())
  }, [householdId])

  if (error) return <p>Błąd: {error}</p>
  if (lists === null || cart === null || !household) return <p>Ładowanie…</p>

  const showList = (list, withBack) => (
    <ShoppingList
      householdId={householdId}
      list={list}
      sections={household.sklep.sekcje}
      people={household.osoby ?? {}}
      products={products}
      recipes={recipes}
      userId={userId}
      onBack={withBack ? () => goBack('lista') : null}
    />
  )
  const creator = (withBack) => (
    <ListCreator
      householdId={householdId}
      entries={cart}
      recipes={recipes}
      products={products}
      // Po utworzeniu z #/lista/nowa przechodzimy od razu do nowej listy (bez wracania do formularza)
      onCreated={withBack ? (id) => navigate(`lista/${id}`, { replace: true }) : null}
      onBack={withBack ? () => goBack('lista') : null}
    />
  )

  if (routeId === 'nowa') return creator(true)
  const routeList = lists.find((l) => l.id === routeId)
  if (routeList) return showList(routeList, true)

  // Skróty, żeby przy jednej liście nie stukać więcej niż dotąd
  if (lists.length === 0) return creator(false)
  if (lists.length === 1 && cart.length === 0) return showList(lists[0], false)

  return (
    <>
      <h1>Listy zakupów</h1>
      <div className="card">
        {lists.map((list) => (
          <ListRow key={list.id} householdId={householdId} list={list} />
        ))}
      </div>
      {cart.length > 0 ? (
        <button className="btn btn-primary new-list-btn" onClick={() => navigate('lista/nowa')}>
          <Icon name="lista" size={20} /> Nowa lista — w koszyku: {cart.length}
        </button>
      ) : (
        <p className="sub">Żeby zrobić kolejną listę, zaznacz koszykiem posiłki w planie.</p>
      )}
    </>
  )
}

// Wiersz w spisie list: nazwa i ile już kupione
function ListRow({ householdId, list }) {
  const [counts, setCounts] = useState(null)

  useEffect(
    () =>
      onSnapshot(collection(db, 'gospodarstwa', householdId, 'listy', list.id, 'pozycje'), (s) =>
        setCounts({ all: s.size, bought: s.docs.filter((d) => d.data().kupione).length }),
      ),
    [householdId, list.id],
  )

  return (
    <button className="row" onClick={() => navigate(`lista/${list.id}`)}>
      <span className="group-tile" style={{ '--c': '#3f9b4f' }} aria-hidden="true">
        🛒
      </span>
      <span className="row-main">
        {list.nazwa}
        {counts && (
          <small>
            kupione {counts.bought} z {counts.all}
          </small>
        )}
      </span>
      <Icon name="dalej" size={20} />
    </button>
  )
}
