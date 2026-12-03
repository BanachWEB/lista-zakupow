import { useEffect, useState } from 'react'
import { collection, doc, onSnapshot } from 'firebase/firestore'
import { db } from '../lib/firebase.js'
import RecipeDetails from '../components/RecipeDetails.jsx'
import RecipeForm from '../components/RecipeForm.jsx'

export default function RecipesPage({ householdId }) {
  const [recipes, setRecipes] = useState(null)
  const [products, setProducts] = useState([])
  const [sections, setSections] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  // null = nie edytujemy, 'nowy' = nowy przepis, inaczej id edytowanego przepisu
  const [editingId, setEditingId] = useState(null)
  const [error, setError] = useState(null)

  useEffect(() => {
    // onSnapshot = „słuchaj na żywo”: wywołuje się od razu i przy każdej zmianie w bazie
    // (np. gdy partnerka doda przepis na swoim telefonie).
    const householdRef = doc(db, 'gospodarstwa', householdId)
    const stopRecipes = onSnapshot(
      collection(householdRef, 'przepisy'),
      (snapshot) => {
        const list = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))
        // Sortujemy po polsku (Ś po S, a nie po Z)
        list.sort((a, b) => a.nazwa.localeCompare(b.nazwa, 'pl'))
        setRecipes(list)
      },
      (e) => setError(e.message),
    )
    // Produkty: nazwy składników (w przepisie jest tylko produktId) i wybór produktu w formularzu
    const stopProducts = onSnapshot(
      collection(householdRef, 'produkty'),
      (snapshot) => setProducts(snapshot.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (e) => setError(e.message),
    )
    // Trasa sklepu — potrzebna, gdy w formularzu przepisu dodajemy nowy produkt
    const stopHousehold = onSnapshot(
      householdRef,
      (snapshot) => setSections(snapshot.data().sklep.sekcje),
      (e) => setError(e.message),
    )

    // Sprzątanie: przestajemy słuchać, gdy strona znika z ekranu
    return () => {
      stopRecipes()
      stopProducts()
      stopHousehold()
    }
  }, [householdId])

  if (error) return <p>Błąd: {error}</p>
  if (recipes === null) return <p>Ładowanie przepisów…</p>

  if (editingId) {
    // Jednostka, w której każdy produkt występuje w przepisach (pierwsza znaleziona)
    const productUnits = {}
    for (const r of recipes) for (const s of r.skladniki) productUnits[s.produktId] ??= s.jednostka

    return (
      <RecipeForm
        recipe={recipes.find((r) => r.id === editingId) ?? null}
        recipes={recipes}
        products={products}
        productUnits={productUnits}
        sections={sections}
        householdId={householdId}
        onClose={(recipeId) => {
          setEditingId(null)
          setSelectedId(recipeId) // po zapisie pokazujemy podgląd przepisu
        }}
      />
    )
  }

  const productsById = Object.fromEntries(products.map((p) => [p.id, p]))
  const selected = recipes.find((r) => r.id === selectedId)
  if (selected) {
    return (
      <RecipeDetails
        recipe={selected}
        products={productsById}
        onBack={() => setSelectedId(null)}
        onEdit={() => setEditingId(selected.id)}
      />
    )
  }

  return (
    <>
      <h1>Przepisy</h1>
      <p className="sub">{recipes.length} w bazie</p>
      <button className="btn btn-primary" onClick={() => setEditingId('nowy')}>
        + Dodaj przepis
      </button>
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
