import { useEffect, useState } from 'react'
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore'
import { db } from '../lib/firebase.js'
import ListCreator from '../components/ListCreator.jsx'
import ShoppingList from '../components/ShoppingList.jsx'

// Zakładka Lista: aktywna lista (zakupy) albo — gdy jej nie ma — tworzenie nowej.
export default function ListPage({ householdId, userId }) {
  const [activeList, setActiveList] = useState(undefined)
  const [household, setHousehold] = useState(null)
  const [recipes, setRecipes] = useState({})
  const [products, setProducts] = useState({})
  const [error, setError] = useState(null)

  useEffect(() => {
    const householdRef = doc(db, 'gospodarstwa', householdId)
    const toMap = (snapshot) => Object.fromEntries(snapshot.docs.map((d) => [d.id, d.data()]))
    const stops = [
      onSnapshot(householdRef, (s) => setHousehold(s.data()), (e) => setError(e.message)),
      onSnapshot(collection(householdRef, 'przepisy'), (s) => setRecipes(toMap(s)), (e) => setError(e.message)),
      onSnapshot(collection(householdRef, 'produkty'), (s) => setProducts(toMap(s)), (e) => setError(e.message)),
      onSnapshot(
        query(collection(householdRef, 'listy'), where('status', '==', 'aktywna')),
        (s) => setActiveList(s.empty ? null : { id: s.docs[0].id, ...s.docs[0].data() }),
        (e) => setError(e.message),
      ),
    ]
    return () => stops.forEach((stop) => stop())
  }, [householdId])

  if (error) return <p>Błąd: {error}</p>
  if (activeList === undefined || !household) return <p>Ładowanie…</p>

  if (activeList) {
    return (
      <ShoppingList
        householdId={householdId}
        list={activeList}
        sections={household.sklep.sekcje}
        people={household.osoby ?? {}}
        products={products}
        recipes={recipes}
        userId={userId}
      />
    )
  }
  return <ListCreator householdId={householdId} recipes={recipes} products={products} />
}
