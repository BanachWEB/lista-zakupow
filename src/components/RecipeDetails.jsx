const UNIT_LABELS = { g: 'g', ml: 'ml', szt: 'szt.', opak: 'opak.' }

export default function RecipeDetails({ recipe, products, onBack }) {
  const macros = recipe.naPorcje

  return (
    <>
      <button className="btn" onClick={onBack}>
        ← Przepisy
      </button>
      <h1 style={{ marginTop: 16 }}>{recipe.nazwa}</h1>
      <p className="sub">{recipe.porcje ? `Porcje: ${recipe.porcje}` : 'Liczba porcji nieuzupełniona'}</p>

      {macros ? (
        <div className="chips">
          <span className="chip">
            <b>{macros.kcal}</b> kcal
          </span>
          <span className="chip">B {macros.bialko} g</span>
          <span className="chip">T {macros.tluszcz} g</span>
          <span className="chip">W {macros.wegle} g</span>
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
              {ingredient.ilosc} {UNIT_LABELS[ingredient.jednostka] ?? ingredient.jednostka}
            </span>
          </div>
        ))}
      </div>

      {recipe.uwagi && <p className="sub">Uwagi: {recipe.uwagi}</p>}
    </>
  )
}
