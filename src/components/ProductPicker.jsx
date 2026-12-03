import { useState } from 'react'
import { normalizeText } from '../lib/produkty.js'

// Wybór produktu do składnika: pokazuje wybrany produkt, a po stuknięciu — szukajkę z podpowiedziami.
export default function ProductPicker({ products, productId, onSelect, onCreate, createLabel = 'Nowy produkt' }) {
  const selected = products.find((p) => p.id === productId)
  const [searching, setSearching] = useState(!selected)
  const [query, setQuery] = useState('')

  if (!searching) {
    return (
      <button type="button" className="input picker-value" onClick={() => setSearching(true)}>
        {selected?.nazwa ?? `${productId} (brak produktu)`}
      </button>
    )
  }

  const text = normalizeText(query.trim())
  const matches = text
    ? products
        .filter((p) => normalizeText(p.nazwa).includes(text))
        .sort((a, b) => a.nazwa.localeCompare(b.nazwa, 'pl'))
        .slice(0, 8)
    : []

  function choose(id) {
    onSelect(id)
    setSearching(false)
    setQuery('')
  }

  return (
    <div>
      <input
        className="input"
        placeholder="Wpisz nazwę produktu…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        autoFocus
      />
      {text && (
        <div className="card picker-list">
          {matches.map((p) => (
            <button type="button" key={p.id} className="row" onClick={() => choose(p.id)}>
              {p.nazwa}
            </button>
          ))}
          <button type="button" className="row picker-new" onClick={() => onCreate(query.trim())}>
            + {createLabel} „{query.trim()}”
          </button>
        </div>
      )}
      {selected && (
        <button type="button" className="btn picker-cancel" onClick={() => setSearching(false)}>
          Zostaw: {selected.nazwa}
        </button>
      )}
    </div>
  )
}
