import { useState } from 'react'
import { doc, setDoc, updateDoc } from 'firebase/firestore'
import { db } from '../lib/firebase.js'
import { showError } from '../lib/komunikaty.js'
import { CATEGORIES, PACKAGES, UNIT_LABELS, makeUniqueId, parseNumber } from '../lib/produkty.js'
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
    // Opakowanie w sklepie (opcjonalne): rodzaj '' = brak, ilość jako tekst (np. „400”)
    opakowanieRodzaj: product.opakowanie?.rodzaj ?? '',
    opakowanieIlosc: product.opakowanie?.ilosc != null ? String(product.opakowanie.ilosc) : '',
    opakowanieJednostka: product.opakowanie?.jednostka ?? 'g',
  })

  function update(field, value) {
    setForm({ ...form, [field]: value })
  }

  function handleSubmit(event) {
    event.preventDefault() // bez tego przeglądarka przeładowałaby stronę
    const { opakowanieRodzaj, opakowanieIlosc, opakowanieJednostka, ...rest } = form
    const packAmount = parseNumber(opakowanieIlosc)
    const data = {
      ...rest,
      nazwa: form.nazwa.trim(),
      // Bez rodzaju albo bez ilości = brak opakowania (lista pokazuje wtedy same gramy)
      opakowanie:
        opakowanieRodzaj && packAmount > 0
          ? { rodzaj: opakowanieRodzaj, ilosc: packAmount, jednostka: opakowanieJednostka }
          : null,
    }
    if (!data.nazwa || !data.sekcja) return

    // Nie czekamy na serwer: Firestore zapisuje zmianę od razu u nas i wysyła ją,
    // gdy jest internet (np. w sklepie bez zasięgu wyśle później).
    if (isNew) {
      const id = makeUniqueId(data.nazwa, takenIds)
      setDoc(doc(db, 'gospodarstwa', householdId, 'produkty', id), data).catch(showError())
      onClose(id)
    } else {
      updateDoc(doc(db, 'gospodarstwa', householdId, 'produkty', product.id), data).catch(showError())
      onClose(product.id)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <button type="button" className="btn" onClick={() => onClose(null)}>
        {backLabel}
      </button>
      <h1 style={{ marginTop: 16 }}>{isNew ? 'Nowy produkt' : 'Edycja produktu'}</h1>

      <div className="card form-card">
        <label className="field">
          Nazwa
          <input className="input" value={form.nazwa} onChange={(e) => update('nazwa', e.target.value)} required />
        </label>
      </div>

      <p className="group-title">W sklepie</p>
      <div className="card form-card">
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
      </div>

      {/* Np. fasolka: w przepisach gramy, w sklepie puszki po 400 g → lista pokaże „6 puszek” */}
      <p className="group-title">Opakowanie (opcjonalnie)</p>
      <div className="card form-card">
        <div className="package-row">
          <select
            className="input"
            aria-label="Rodzaj opakowania"
            value={form.opakowanieRodzaj}
            onChange={(e) => update('opakowanieRodzaj', e.target.value)}
          >
            <option value="">brak</option>
            {PACKAGES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.formy[0]}
              </option>
            ))}
          </select>
          {form.opakowanieRodzaj && (
            <>
              <span className="package-po">po</span>
              <input
                className="input package-amount"
                inputMode="decimal"
                placeholder="400"
                aria-label="Ile w opakowaniu"
                value={form.opakowanieIlosc}
                onChange={(e) => update('opakowanieIlosc', e.target.value)}
              />
              <select
                className="input package-unit"
                aria-label="Jednostka opakowania"
                value={form.opakowanieJednostka}
                onChange={(e) => update('opakowanieJednostka', e.target.value)}
              >
                {['g', 'ml', 'szt'].map((u) => (
                  <option key={u} value={u}>
                    {UNIT_LABELS[u]}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>
        {form.opakowanieRodzaj && (
          <p className="form-hint">Jednostka taka jak w przepisach — inaczej lista zostawi same gramy.</p>
        )}
      </div>

      <p className="group-title">Na liście</p>
      <div className="card form-card">
        <label className="check">
          <input type="checkbox" checked={form.wDomu} onChange={(e) => update('wDomu', e.target.checked)} />
          Zwykle mam w domu
        </label>

        <label className="check">
          <input type="checkbox" checked={form.niekupowany} onChange={(e) => update('niekupowany', e.target.checked)} />
          Nie kupujemy (np. woda)
        </label>
      </div>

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
