import { mealsLabel } from '../lib/plan.js'
import { UNIT_LABELS, formatNumber } from '../lib/produkty.js'

export default function RecipeDetails({ recipe, products, onBack, onEdit }) {
  const macros = recipe.naPorcje

  return (
    <>
      <div className="actions" style={{ marginTop: 0, justifyContent: 'space-between' }}>
        <button className="btn" onClick={onBack}>
          ← Przepisy
        </button>
        <button className="btn" onClick={onEdit}>
          Edytuj
        </button>
      </div>
      <h1 style={{ marginTop: 16 }}>{recipe.nazwa}</h1>
      <p className="sub">
        {recipe.porcje ? `Porcje: ${recipe.porcje}` : 'Liczba porcji nieuzupełniona'}
        {' · '}
        {mealsLabel(recipe) || 'rodzaj posiłku nieuzupełniony'}
      </p>

      {macros ? (
        <div className="chips">
          <span className="chip">
            <b>{formatNumber(macros.kcal, 0)}</b> kcal
          </span>
          <span className="chip">B {formatNumber(macros.bialko)} g</span>
          <span className="chip">T {formatNumber(macros.tluszcz)} g</span>
          <span className="chip">W {formatNumber(macros.wegle)} g</span>
          <span className="chip">na porcję</span>
        </div>
      ) : (
        <p className="sub">Kalorie i makro nieuzupełnione</p>
      )}

      <div className="card">
        {recipe.skladniki.map((ingredient, index) => (
          <div key={index} className="row">
            <span className="row-main">
              {products[ingredient.produktId]?.nazwa ?? `${ingredient.produktId} (brak produktu)`}
            </span>
            <span className="qty">
              {formatNumber(ingredient.ilosc)} {UNIT_LABELS[ingredient.jednostka] ?? ingredient.jednostka}
            </span>
          </div>
        ))}
      </div>

      {recipe.uwagi && <p className="sub">Uwagi: {recipe.uwagi}</p>}
    </>
  )
}
