import { useEffect, useState } from 'react'
import { collection, doc, onSnapshot } from 'firebase/firestore'
import { db } from '../lib/firebase.js'
import RecipeDetails from '../components/RecipeDetails.jsx'
import RecipeForm from '../components/RecipeForm.jsx'
import MealFilter from '../components/MealFilter.jsx'
import { MEALS, finishRecipeFromPlan, matchesMeal, recipeEmoji, recipeFromPlanDraft, recipeTile } from '../lib/plan.js'
import { formatNumber, normalizeText } from '../lib/produkty.js'
import { goBack, navigate, useRoute } from '../lib/nawigacja.js'

export default function RecipesPage({ householdId }) {
  const [recipes, setRecipes] = useState(null)
  const [products, setProducts] = useState([])
  const [sections, setSections] = useState([])
  // Ekran z adresu: #/przepisy (lista), #/przepisy/nowy, #/przepisy/<id> (podgląd), #/przepisy/<id>/edycja
  const [, routeId, routeAction] = useRoute()
  const editingId = routeId === 'nowy' ? 'nowy' : routeAction === 'edycja' ? routeId : null
  const selectedId = editingId ? null : routeId
  const [mealFilter, setMealFilter] = useState('wszystkie')
  const [search, setSearch] = useState('')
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

  // #/przepisy/nowy/plan = nowe danie dodawane z panelu planu (po zapisie wraca do planu)
  const fromPlan = editingId === 'nowy' && routeAction === 'plan' ? recipeFromPlanDraft() : null
  const planSlotPath = fromPlan && `plan/${fromPlan.data}/${fromPlan.posilek}/nowy`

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
        draft={fromPlan && { nazwa: fromPlan.nazwa, posilki: [fromPlan.posilek] }}
        onClose={(recipeId) => {
          if (fromPlan) {
            finishRecipeFromPlan(recipeId)
            goBack(planSlotPath)
          } else if (!recipeId) navigate('przepisy', { replace: true }) // przepis usunięty
          else if (editingId === 'nowy') navigate(`przepisy/${recipeId}`, { replace: true }) // podgląd nowego
          else goBack(`przepisy/${recipeId}`) // z edycji z powrotem do podglądu
        }}
        onCancel={() => goBack(planSlotPath || (editingId === 'nowy' ? 'przepisy' : `przepisy/${editingId}`))}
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
        onBack={() => goBack('przepisy')}
        onEdit={() => navigate(`przepisy/${selected.id}/edycja`)}
      />
    )
  }

  const untaggedCount = recipes.filter((r) => matchesMeal(r, 'bez')).length
  // Szukamy po nazwie przepisu i po składnikach („cukinia” znajdzie wszystko z cukinią)
  const query = normalizeText(search.trim())
  const matchesSearch = (recipe) =>
    !query ||
    normalizeText(recipe.nazwa).includes(query) ||
    recipe.skladniki.some((s) => normalizeText(productsById[s.produktId]?.nazwa ?? '').includes(query))
  const visible = recipes.filter((r) => matchesMeal(r, mealFilter) && matchesSearch(r))

  return (
    <>
      <h1>Przepisy</h1>
      <p className="sub">
        {recipes.length} w bazie{untaggedCount > 0 && ` · ${untaggedCount} bez rodzaju posiłku`}
      </p>
      <button className="btn btn-primary" onClick={() => navigate('przepisy/nowy')}>
        + Dodaj przepis
      </button>
      <div className="toolbar">
        <input
          type="search"
          className="input"
          placeholder="Szukaj przepisu lub składnika…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      <MealFilter value={mealFilter} onChange={setMealFilter} showUntagged={untaggedCount > 0 || mealFilter === 'bez'} />
      {visible.length === 0 && <p className="sub">Nic nie pasuje.</p>}
      {/* Siatka kart po 2 w rzędzie: emoji na kolorowym tle, nazwa, kcal, etykiety */}
      <div className="recipe-grid">
        {visible.map((recipe) => (
          <button key={recipe.id} className="recipe-card" onClick={() => navigate(`przepisy/${recipe.id}`)}>
            <span className="recipe-card-tile" style={{ background: recipeTile(recipe) }} aria-hidden="true">
              {recipeEmoji(recipe)}
              {recipe.naPorcje?.kcal != null && (
                <span className="recipe-card-kcal">{formatNumber(recipe.naPorcje.kcal, 0)} kcal</span>
              )}
            </span>
            <span className="recipe-card-name">{recipe.nazwa}</span>
            {/* Etykiety: rodzaje posiłku i „do pracy” */}
            <span className="tags">
              {MEALS.filter((m) => recipe.posilki?.includes(m.id)).map((m) => (
                <span key={m.id} className="tag">
                  {m.nazwa}
                </span>
              ))}
              {recipe.doPracy && <span className="tag tag-work">do pracy</span>}
              {!recipe.posilki?.length && <span className="tag tag-missing">bez rodzaju</span>}
            </span>
          </button>
        ))}
      </div>
    </>
  )
}
