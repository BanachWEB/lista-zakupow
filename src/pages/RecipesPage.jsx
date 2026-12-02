import { useEffect, useState } from 'react'
import { collection, onSnapshot } from 'firebase/firestore'
import { db } from '../lib/firebase.js'
import RecipeDetails from '../components/RecipeDetails.jsx'

export default function RecipesPage({ householdId }) {
  const [recipes, setRecipes] = useState(null)
  const [products, setProducts] = useState({})
  const [selectedId, setSelectedId] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    // onSnapshot = „słuchaj na żywo”: wywołuje się od razu i przy każdej zmianie w bazie
    // (np. gdy partnerka doda przepis na swoim telefonie).
    const recipesRef = collection(db, 'gospodarstwa', householdId, 'przepisy')
    const stopRecipes = onSnapshot(
      recipesRef,
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))
        // Sortujemy po polsku (Ś po S, a nie po Z)
        list.sort((a, b) => a.nazwa.localeCompare(b.nazwa, 'pl'))
        setRecipes(list)
      },
      (e) => setError(e.message),
    )

    // Produkty potrzebne do nazw składników (w przepisie jest tylko produktId)
    const productsRef = collection(db, 'gospodarstwa', householdId, 'produkty')
    const stopProducts = onSnapshot(
      productsRef,
      (snapshot) => setProducts(Object.fromEntries(snapshot.docs.map((d) => [d.id, d.data()]))),
      (e) => setError(e.message),
    )

    // Sprzątanie: przestajemy słuchać, gdy strona znika z ekranu
    return () => {
      stopRecipes()
      stopProducts()
    }
  }, [householdId])

  if (error) return <p>Błąd: {error}</p>
  if (recipes === null) return <p>Ładowanie przepisów…</p>

  const selected = recipes.find((r) => r.id === selectedId)
  if (selected) {
    return <RecipeDetails recipe={selected} products={products} onBack={() => setSelectedId(null)} />
  }

  return (
    <>
      <h1>Przepisy</h1>
      <p className="sub">{recipes.length} w bazie</p>
      <div className="card">
        {recipes.map((recipe) => (
          <button key={recipe.id} className="row" onClick={() => setSelectedId(recipe.id)}>
            <span className="row-main">
              {recipe.nazwa}
              <small>
                {recipe.skladniki.length} składników
                {recipe.naPorcje?.kcal ? ` · ${recipe.naPorcje.kcal} kcal/porcję` : ''}
              </small>
            </span>
            <span aria-hidden="true">›</span>
          </button>
        ))}
      </div>
    </>
  )
}
