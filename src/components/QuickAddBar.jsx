import { showError } from '../lib/komunikaty.js'
import { useState } from 'react'
import { addDoc, collection } from 'firebase/firestore'
import { normalizeText } from '../lib/produkty.js'
import { parseQuickItem } from '../lib/lista.js'

// Pole „Dopisz produkt…” przy dolnej krawędzi listy. Można wpisać ilość: „mleko 2 l”, „jajka 10”.
// Produkt z bazy (podpowiedź albo dokładnie ta sama nazwa) zna swoje miejsce w sklepie;
// inny tekst trafia do grupy „Inne”.
export default function QuickAddBar({ listRef, products }) {
  const [text, setText] = useState('')
  const parsed = parseQuickItem(text)
  const query = normalizeText(parsed.nazwa)
  const productList = Object.entries(products).map(([id, p]) => ({ id, ...p }))
  const suggestions = query
    ? productList
        .filter((p) => normalizeText(p.nazwa).includes(query))
        .sort((a, b) => a.nazwa.localeCompare(b.nazwa, 'pl'))
        .slice(0, 5)
    : []

  function add(product) {
    if (!parsed.nazwa) return
    addDoc(collection(listRef, 'pozycje'), {
      produktId: product?.id ?? null,
      nazwa: product?.nazwa ?? parsed.nazwa,
      ilosc: parsed.ilosc,
      jednostka: parsed.jednostka,
      zrodla: [],
      sekcja: product?.sekcja ?? null,
      kategoria: product?.kategoria ?? 'inne',
      wDomu: false,
      kupione: false,
      kupilKto: null,
      reczna: true,
    }).catch(showError('Nie udało się dopisać'))
    setText('')
  }

  function handleSubmit(event) {
    event.preventDefault()
    // Enter: jeśli nazwa to dokładnie produkt z bazy — bierzemy produkt, inaczej dopisujemy tekst
    add(productList.find((p) => normalizeText(p.nazwa) === query))
  }

  return (
    <form className="quick-add" onSubmit={handleSubmit}>
      {suggestions.length > 0 && (
        <div className="card quick-add-suggestions">
          {suggestions.map((p) => (
            <button key={p.id} type="button" className="row" onClick={() => add(p)}>
              {p.nazwa}
            </button>
          ))}
          <button type="button" className="row picker-new" onClick={() => add(null)}>
            + Dopisz „{parsed.nazwa}” spoza bazy
          </button>
        </div>
      )}
      <div className="quick-add-row">
        <input
          className="input"
          placeholder="Dopisz produkt, np. mleko 2 l"
          value={text}
          onChange={(e) => setText(e.target.value)}
          enterKeyHint="done"
        />
        <button type="submit" className="btn btn-round" aria-label="Dopisz" disabled={!parsed.nazwa}>
          +
        </button>
      </div>
    </form>
  )
}
