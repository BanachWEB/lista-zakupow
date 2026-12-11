import { useState } from 'react'
import { doc, setDoc, updateDoc } from 'firebase/firestore'
import { db } from '../lib/firebase.js'
import { CATEGORIES, makeUniqueId } from '../lib/produkty.js'
import { useFormScreen } from '../lib/nawigacja.js'

// Edycja produktu (product ma id) albo nowy produkt (product bez id, np. { nazwa: 'Cukinia' }).
// takenIds — id istniejących produktów, potrzebne tylko przy nowym (żeby nie nadpisać innego).
export default function ProductForm({ product, sections, householdId, takenIds, onClose, backLabel = '← Produkty' }) {
  const isNew = !product.id
  useFormScreen()
  // Formularz pracuje na kopii — baza zmienia się dopiero po „Zapisz”
  const [form, setForm] = useState({
    nazwa: product.nazwa ?? '',
    sekcja: product.sekcja ?? '',
    kategoria: product.kategoria ?? 'inne',
    wDomu: product.wDomu ?? false,
    niepotwierdzone: product.niepotwierdzone ?? false,
    niekupowany: product.niekupowany ?? false,
  })

  function update(field, value) {
    setForm({ ...form, [field]: value })
  }

  function handleSubmit(event) {
    event.preventDefault() // bez tego przeglądarka przeładowałaby stronę
    const data = { ...form, nazwa: form.nazwa.trim() }
    if (!data.nazwa || !data.sekcja) return

    // Nie czekamy na serwer: Firestore zapisuje zmianę od razu u nas i wysyła ją,
    // gdy jest internet (np. w sklepie bez zasięgu wyśle później).
    const showError = (e) => alert('Nie udało się zapisać: ' + e.message)
    if (isNew) {
      const id = makeUniqueId(data.nazwa, takenIds)
      setDoc(doc(db, 'gospodarstwa', householdId, 'produkty', id), data).catch(showError)
      onClose(id)
    } else {
      updateDoc(doc(db, 'gospodarstwa', householdId, 'produkty', product.id), data).catch(showError)
      onClose(product.id)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <button type="button" className="btn" onClick={() => onClose(null)}>
        {backLabel}
      </button>
      <h1 style={{ marginTop: 16 }}>{isNew ? 'Nowy produkt' : 'Edycja produktu'}</h1>

      <label className="field">
        Nazwa
        <input className="input" value={form.nazwa} onChange={(e) => update('nazwa', e.target.value)} required />
      </label>

      <label className="field">
        Miejsce w sklepie
        <select className="input" value={form.sekcja} onChange={(e) => update('sekcja', e.target.value)} required>
          <option value="" disabled>
            Wybierz sekcję…
          </option>
          {sections.map((s) => (
            <option key={s.id} value={s.id}>
              {s.nazwa}
            </option>
          ))}
        </select>
      </label>

      <label className="check">
        <input
          type="checkbox"
          checked={form.niepotwierdzone}
          onChange={(e) => update('niepotwierdzone', e.target.checked)}
        />
        Miejsce do sprawdzenia
      </label>

      <label className="field">
        Kategoria
        <select className="input" value={form.kategoria} onChange={(e) => update('kategoria', e.target.value)}>
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nazwa}
            </option>
          ))}
        </select>
      </label>

      <label className="check">
        <input type="checkbox" checked={form.wDomu} onChange={(e) => update('wDomu', e.target.checked)} />
        Zwykle mam w domu (dopisek „masz w domu?”)
      </label>

      <label className="check">
        <input type="checkbox" checked={form.niekupowany} onChange={(e) => update('niekupowany', e.target.checked)} />
        Nie kupujemy (nie trafia na listę, np. woda)
      </label>

      <div className="actions action-bar">
        <button type="submit" className="btn btn-primary">
          {isNew ? 'Dodaj produkt' : 'Zapisz'}
        </button>
        <button type="button" className="btn" onClick={() => onClose(null)}>
          Anuluj
        </button>
      </div>
    </form>
  )
}
