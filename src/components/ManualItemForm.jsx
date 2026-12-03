import { useState } from 'react'
import { addDoc, collection } from 'firebase/firestore'
import { UNIT_LABELS, parseNumber } from '../lib/produkty.js'
import ProductPicker from './ProductPicker.jsx'

// Dopisanie pozycji spoza przepisów: produkt z bazy (wtedy zna swoje miejsce w sklepie)
// albo dowolny tekst (trafia do grupy „Inne”). Ilość opcjonalna.
export default function ManualItemForm({ listRef, products, onClose }) {
  const [productId, setProductId] = useState(null)
  const [freeName, setFreeName] = useState(null)
  const [amount, setAmount] = useState('')
  const [unit, setUnit] = useState('szt')

  const product = products[productId]
  const productList = Object.entries(products).map(([id, p]) => ({ id, ...p }))
  const name = product?.nazwa ?? freeName

  function handleAdd() {
    if (!name) return
    addDoc(collection(listRef, 'pozycje'), {
      produktId: productId,
      nazwa: name,
      ilosc: parseNumber(amount),
      jednostka: parseNumber(amount) == null ? null : unit,
      zrodla: [],
      sekcja: product?.sekcja ?? null,
      kategoria: product?.kategoria ?? 'inne',
      wDomu: false,
      kupione: false,
      kupilKto: null,
      reczna: true,
    }).catch((e) => alert('Nie udało się dopisać: ' + e.message))
    onClose()
  }

  return (
    <div className="card ingredient">
      {freeName === null ? (
        <ProductPicker
          products={productList}
          productId={productId}
          onSelect={(id) => setProductId(id)}
          onCreate={(text) => setFreeName(text)}
          createLabel="Dopisz spoza bazy"
        />
      ) : (
        <button type="button" className="input picker-value" onClick={() => setFreeName(null)}>
          {freeName} <small>(spoza bazy)</small>
        </button>
      )}
      <div className="ingredient-amount">
        <input
          className="input"
          inputMode="decimal"
          placeholder="Ilość (opcjonalnie)"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
        <select className="input" value={unit} onChange={(e) => setUnit(e.target.value)}>
          {Object.entries(UNIT_LABELS).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <div className="actions" style={{ marginTop: 8 }}>
        <button type="button" className="btn btn-primary" onClick={handleAdd} disabled={!name}>
          Dopisz
        </button>
        <button type="button" className="btn" onClick={onClose}>
          Anuluj
        </button>
      </div>
    </div>
  )
}
