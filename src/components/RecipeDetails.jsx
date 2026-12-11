import { mealsLabel, recipeEmoji, recipeTile } from '../lib/plan.js'
import { UNIT_LABELS, formatNumber } from '../lib/produkty.js'
import BackButton from './BackButton.jsx'

export default function RecipeDetails({ recipe, products, onBack, onEdit }) {
  const macros = recipe.naPorcje

  return (
    <>
      <div className="actions" style={{ marginTop: 0, justifyContent: 'space-between', alignItems: 'center' }}>
        <BackButton onClick={onBack} />
        <button className="btn" onClick={onEdit}>
          Edytuj
        </button>
      </div>
      <div className="recipe-hero" style={{ background: recipeTile(recipe) }} aria-hidden="true">
        {recipeEmoji(recipe)}
      </div>
      <h1 style={{ marginTop: 16 }}>{recipe.nazwa}</h1>
      <p className="sub">
        {recipe.porcje ? `Porcje: ${recipe.porcje}` : 'Liczba porcji nieuzupełniona'}
        {' · '}
        {mealsLabel(recipe) || 'rodzaj posiłku nieuzupełniony'}
      </p>

      {/* Kcal i makro jednej porcji: kolory makro takie same jak na planie */}
      {macros ? (
        <div className="macro-tiles">
          <div className="macro-tile">
            <b>{formatNumber(macros.kcal, 0)}</b>
            <small>kcal</small>
          </div>
          <div className="macro-tile" style={{ '--c': 'var(--macro-b)' }}>
            <b>{formatNumber(macros.bialko)} g</b>
            <small>białko</small>
          </div>
          <div className="macro-tile" style={{ '--c': 'var(--macro-t)' }}>
            <b>{formatNumber(macros.tluszcz)} g</b>
            <small>tłuszcz</small>
          </div>
          <div className="macro-tile" style={{ '--c': 'var(--macro-w)' }}>
            <b>{formatNumber(macros.wegle)} g</b>
            <small>węgle</small>
          </div>
        </div>
      ) : (
        <p className="sub">Kalorie i makro nieuzupełnione</p>
      )}
      {macros && <p className="sub macro-note">na porcję</p>}

      <p className="field-label">Składniki</p>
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
