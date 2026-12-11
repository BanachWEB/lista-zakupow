import { useState } from 'react'
import { deleteDoc, doc, setDoc } from 'firebase/firestore'
import { db } from '../lib/firebase.js'
import { showError, showMessage } from '../lib/komunikaty.js'
import { UNIT_LABELS, makeUniqueId, parseNumber } from '../lib/produkty.js'
import { DISH_EMOJI, MEALS, recipeEmoji } from '../lib/plan.js'
import { currentPath, goBack, navigate, useFormScreen, useRoute } from '../lib/nawigacja.js'
import ProductPicker from './ProductPicker.jsx'
import ProductForm from './ProductForm.jsx'
import BackButton from './BackButton.jsx'

const MACROS = [
  { id: 'kcal', nazwa: 'kcal' },
  { id: 'bialko', nazwa: 'Białko (g)' },
  { id: 'tluszcz', nazwa: 'Tłuszcz (g)' },
  { id: 'wegle', nazwa: 'Węgle (g)' },
]

// key — stały identyfikator wiersza, żeby React nie pomylił wierszy po usunięciu jednego (nie trafia do bazy)
const emptyIngredient = () => ({ key: crypto.randomUUID(), produktId: null, ilosc: '', jednostka: 'g', nazwaFitatu: null })

// Dodawanie (recipe = null) albo edycja przepisu.
// draft — wstępne dane nowego przepisu (np. z planu: { nazwa: 'Skyr waniliowy', posilki: ['sniadanie'] }).
// productUnits — w jakiej jednostce produkt jest w innych przepisach (żeby pozycje sumowały się na liście).
export default function RecipeForm({ recipe, recipes, products, productUnits, sections, householdId, draft, onClose, onCancel }) {
  const isNew = !recipe
  useFormScreen()
  // Nowy produkt otwiera się jako osobny ekran (…/produkt), żeby „Wstecz” wracało do przepisu
  const productScreen = useRoute().at(-1) === 'produkt'
  // W formularzu liczby trzymamy jako tekst (żeby dało się wpisać np. „1,5”); zamieniamy je przy zapisie
  const [form, setForm] = useState(() => ({
    nazwa: recipe?.nazwa ?? draft?.nazwa ?? '',
    skrot: recipe?.skrot ?? '',
    porcje: recipe?.porcje != null ? String(recipe.porcje) : '',
    posilki: recipe?.posilki ?? draft?.posilki ?? [],
    doPracy: recipe?.doPracy ?? false,
    emoji: recipe?.emoji ?? null,
    naPorcje: Object.fromEntries(MACROS.map((m) => [m.id, recipe?.naPorcje?.[m.id] != null ? String(recipe.naPorcje[m.id]) : ''])),
    skladniki: recipe?.skladniki.map((s) => ({ ...s, key: crypto.randomUUID(), ilosc: String(s.ilosc) })) ?? [
      emptyIngredient(),
    ],
  }))
  // Gdy dodajemy nowy produkt z poziomu składnika: { index, nazwa }
  const [newProduct, setNewProduct] = useState(null)
  const [error, setError] = useState(null)
  // Ile razy przeliczono przepis w tym formularzu (do podpowiedzi „Przeliczono ×3”)
  const [scaled, setScaled] = useState(1)
  // Pola przeliczania: własny mnożnik (np. „1,5”) albo docelowe kcal na porcję (np. „600”)
  const [customFactor, setCustomFactor] = useState('')
  const [targetKcal, setTargetKcal] = useState('')

  function update(field, value) {
    setForm({ ...form, [field]: value })
  }

  function updateIngredient(index, changes) {
    update('skladniki', form.skladniki.map((s, i) => (i === index ? { ...s, ...changes } : s)))
  }

  // Przeliczenie przepisu: składniki i kcal/makro na porcję razy factor (liczba porcji zostaje).
  // Np. przepis z Fitatu na 1 kanapkę, a porcja to 3 kanapki → ×3.
  function scaleRecipe(factor) {
    const scale = (text, digits) => {
      const value = parseNumber(text)
      if (value == null) return text
      const rounded = Math.round(value * factor * 10 ** digits) / 10 ** digits
      return String(rounded).replace('.', ',')
    }
    // Zaokrąglenie składników: gramy i mililitry od 10 w górę do pełnych, sztuki do 0,1
    const ingredientDigits = (s) => {
      if (s.jednostka === 'szt' || s.jednostka === 'opak') return 1
      return (parseNumber(s.ilosc) ?? 0) * factor >= 10 ? 0 : 1
    }
    setForm({
      ...form,
      skladniki: form.skladniki.map((s) => ({ ...s, ilosc: scale(s.ilosc, ingredientDigits(s)) })),
      naPorcje: Object.fromEntries(MACROS.map((m) => [m.id, scale(form.naPorcje[m.id], m.id === 'kcal' ? 0 : 1)])),
    })
    setScaled(scaled * factor)
  }

  function applyCustomFactor() {
    const factor = parseNumber(customFactor)
    if (!(factor > 0)) return
    scaleRecipe(factor)
    setCustomFactor('')
  }

  // Porcja dopasowana do kcal: mnożnik = docelowe kcal ÷ obecne kcal porcji
  function applyTargetKcal() {
    const target = parseNumber(targetKcal)
    const current = parseNumber(form.naPorcje.kcal)
    if (!(target > 0) || !(current > 0)) return
    scaleRecipe(target / current)
    setTargetKcal('')
  }

  function selectProduct(index, productId) {
    // Podpowiadamy jednostkę, w której ten produkt jest już w innych przepisach
    const changes = { produktId: productId, nazwaFitatu: null }
    if (productUnits[productId]) changes.jednostka = productUnits[productId]
    updateIngredient(index, changes)
  }

  function handleSubmit(event) {
    event.preventDefault()
    const nazwa = form.nazwa.trim()
    const porcje = parseNumber(form.porcje)
    // Pomijamy całkiem puste wiersze składników
    const filled = form.skladniki.filter((s) => s.produktId || s.ilosc.trim())

    if (!nazwa) return setError('Podaj nazwę przepisu.')
    if (!porcje || porcje <= 0) return setError('Podaj liczbę porcji (potrzebna do przeliczania listy zakupów).')
    if (filled.some((s) => !s.produktId)) return setError('Każdy składnik musi mieć wybrany produkt.')
    if (filled.some((s) => !(parseNumber(s.ilosc) > 0))) return setError('Każdy składnik musi mieć ilość większą od zera.')

    const macros = Object.fromEntries(MACROS.map((m) => [m.id, parseNumber(form.naPorcje[m.id])]))
    const data = {
      nazwa,
      skrot: form.skrot.trim() || nazwa.toLowerCase(),
      porcje,
      // w kolejności z MEALS (śniadanie, obiad…), niezależnie od kolejności klikania
      posilki: MEALS.map((m) => m.id).filter((id) => form.posilki.includes(id)),
      doPracy: form.doPracy,
      emoji: form.emoji,
      naPorcje: Object.values(macros).every((v) => v === null) ? null : macros,
      skladniki: filled.map((s) => ({
        produktId: s.produktId,
        ilosc: parseNumber(s.ilosc),
        jednostka: s.jednostka,
        nazwaFitatu: s.nazwaFitatu ?? null,
      })),
      dlaKogo: recipe?.dlaKogo ?? 'wspolne',
      zrodlo: recipe?.zrodlo ?? 'reczne',
    }

    const id = isNew ? makeUniqueId(nazwa, new Set(recipes.map((r) => r.id))) : recipe.id
    // Jak przy produkcie: nie czekamy na serwer, zapis dojdzie, gdy będzie internet
    setDoc(doc(db, 'gospodarstwa', householdId, 'przepisy', id), data).catch(showError())
    onClose(id)
  }

  function handleDelete() {
    const { id, ...data } = recipe
    const recipeRef = doc(db, 'gospodarstwa', householdId, 'przepisy', id)
    deleteDoc(recipeRef).catch(showError('Nie udało się usunąć'))
    // Zamiast pytania „Na pewno?” — komunikat z „Cofnij” (przywraca cały przepis pod tym samym id)
    showMessage(`Usunięto przepis: ${recipe.nazwa}`, { undo: () => setDoc(recipeRef, data).catch(showError()) })
    onClose(null)
  }

  function openNewProduct(index, nazwa) {
    setNewProduct({ index, nazwa })
    navigate(`${currentPath()}/produkt`)
  }

  // Ekran dodawania nowego produktu — formularz przepisu czeka „pod spodem” ze wszystkim, co już wpisane
  if (newProduct && productScreen) {
    return (
      <ProductForm
        product={{ nazwa: newProduct.nazwa }}
        sections={sections}
        householdId={householdId}
        takenIds={new Set(products.map((p) => p.id))}
        onClose={(productId) => {
          if (productId) selectProduct(newProduct.index, productId)
          setNewProduct(null)
          goBack(currentPath().replace(/\/produkt$/, ''))
        }}
      />
    )
  }

  return (
    <form onSubmit={handleSubmit}>
      <BackButton onClick={onCancel} />
      <h1>{isNew ? 'Nowy przepis' : 'Edycja przepisu'}</h1>

      <label className="field">
        Nazwa
        <input className="input" value={form.nazwa} onChange={(e) => update('nazwa', e.target.value)} required />
      </label>

      <div className="field-row">
        <label className="field">
          Skrót na liście
          <input
            className="input"
            value={form.skrot}
            placeholder="np. makaron"
            onChange={(e) => update('skrot', e.target.value)}
          />
        </label>
        <label className="field field-small">
          Porcje
          <input
            className="input"
            inputMode="decimal"
            value={form.porcje}
            onChange={(e) => update('porcje', e.target.value)}
          />
        </label>
      </div>

      <p className="field-label">Rodzaj posiłku (można kilka)</p>
      <div className="segmented">
        {MEALS.map((m) => {
          const selected = form.posilki.includes(m.id)
          return (
            <button
              key={m.id}
              type="button"
              className="btn"
              aria-pressed={selected}
              onClick={() => update('posilki', selected ? form.posilki.filter((id) => id !== m.id) : [...form.posilki, m.id])}
            >
              {m.nazwa}
            </button>
          )
        })}
      </div>
      <label className="check">
        <input type="checkbox" checked={form.doPracy} onChange={(e) => update('doPracy', e.target.checked)} />
        Nadaje się do pracy
      </label>

      {/* Emoji dania na planie i w przepisach. Bez wyboru — zgadujemy z nazwy. */}
      <p className="field-label">Ikona dania</p>
      <div className="emoji-grid">
        {DISH_EMOJI.map((emoji) => {
          const selected = (form.emoji ?? recipeEmoji({ nazwa: form.nazwa, posilki: form.posilki })) === emoji
          return (
            <button
              key={emoji}
              type="button"
              className="emoji-btn"
              aria-pressed={selected}
              aria-label={`Ikona ${emoji}`}
              onClick={() => update('emoji', emoji)}
            >
              {emoji}
            </button>
          )
        })}
      </div>

      <p className="field-label">Na porcję (opcjonalnie)</p>
      <div className="macros">
        {MACROS.map((m) => (
          <label key={m.id} className="field">
            {m.nazwa}
            <input
              className="input"
              inputMode="decimal"
              value={form.naPorcje[m.id]}
              onChange={(e) => update('naPorcje', { ...form.naPorcje, [m.id]: e.target.value })}
            />
          </label>
        ))}
      </div>

      {/* Gdy porcja z Fitatu jest za mała (np. 1 kanapka, a jesz 3) */}
      <div className="scale-box">
        <p>
          Porcja za mała albo za duża? Przelicz cały przepis — składniki i kcal na porcję.
          {scaled !== 1 && (
            <b> Przeliczono ×{String(Math.round(scaled * 100) / 100).replace('.', ',')} — sprawdź i zapisz.</b>
          )}
        </p>
        <div className="segmented">
          {[
            { factor: 0.5, label: '×½' },
            { factor: 1.5, label: '×1½' },
            { factor: 2, label: '×2' },
            { factor: 3, label: '×3' },
          ].map((option) => (
            <button key={option.label} type="button" className="btn btn-small" onClick={() => scaleRecipe(option.factor)}>
              {option.label}
            </button>
          ))}
        </div>

        {/* Dowolny mnożnik, np. 2,5 albo 0,75 */}
        <div className="scale-row">
          <label className="scale-field">
            <span>×</span>
            <input
              className="input"
              inputMode="decimal"
              placeholder="np. 2,5"
              aria-label="Własny mnożnik"
              value={customFactor}
              onChange={(e) => setCustomFactor(e.target.value)}
              // Enter przelicza zamiast zapisywać cały formularz
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), applyCustomFactor())}
            />
          </label>
          <button
            type="button"
            className="btn btn-small"
            disabled={!(parseNumber(customFactor) > 0)}
            onClick={applyCustomFactor}
          >
            Przelicz
          </button>
        </div>

        {/* Porcja dopasowana do kcal (np. „chcę 600 kcal na porcję”) */}
        {parseNumber(form.naPorcje.kcal) > 0 && (
          <div className="scale-row">
            <label className="scale-field">
              <input
                className="input"
                inputMode="numeric"
                placeholder="np. 600"
                aria-label="Docelowe kcal na porcję"
                value={targetKcal}
                onChange={(e) => setTargetKcal(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), applyTargetKcal())}
              />
              <span>kcal na porcję</span>
            </label>
            <button
              type="button"
              className="btn btn-small"
              disabled={!(parseNumber(targetKcal) > 0)}
              onClick={applyTargetKcal}
            >
              Dopasuj
            </button>
          </div>
        )}
      </div>

      <p className="field-label">Składniki</p>
      {form.skladniki.map((ingredient, index) => {
        const expectedUnit = productUnits[ingredient.produktId]
        return (
          <div key={ingredient.key} className="card ingredient">
            <ProductPicker
              products={products}
              productId={ingredient.produktId}
              onSelect={(productId) => selectProduct(index, productId)}
              onCreate={(nazwa) => openNewProduct(index, nazwa)}
            />
            <div className="ingredient-amount">
              <input
                className="input"
                inputMode="decimal"
                placeholder="Ilość"
                value={ingredient.ilosc}
                onChange={(e) => updateIngredient(index, { ilosc: e.target.value })}
              />
              <select
                className="input"
                value={ingredient.jednostka}
                onChange={(e) => updateIngredient(index, { jednostka: e.target.value })}
              >
                {Object.entries(UNIT_LABELS).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn"
                aria-label="Usuń składnik"
                onClick={() => update('skladniki', form.skladniki.filter((_, i) => i !== index))}
              >
                ✕
              </button>
            </div>
            {expectedUnit && expectedUnit !== ingredient.jednostka && (
              <small className="warning">
                W innych przepisach ten produkt jest w „{UNIT_LABELS[expectedUnit]}” — na liście się nie zsumują.
              </small>
            )}
          </div>
        )
      })}
      <button type="button" className="btn" onClick={() => update('skladniki', [...form.skladniki, emptyIngredient()])}>
        + Dodaj składnik
      </button>

      {error && <p className="warning">{error}</p>}

      <div className="actions action-bar">
        <button type="submit" className="btn btn-primary">
          {isNew ? 'Dodaj przepis' : 'Zapisz'}
        </button>
        <button type="button" className="btn" onClick={onCancel}>
          Anuluj
        </button>
      </div>

      {!isNew && (
        <button type="button" className="btn btn-danger" onClick={handleDelete}>
          Usuń przepis
        </button>
      )}
    </form>
  )
}
