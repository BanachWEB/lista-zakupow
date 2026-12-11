import { useState } from 'react'
import { doc, updateDoc } from 'firebase/firestore'
import { db } from '../lib/firebase.js'
import { showError } from '../lib/komunikaty.js'
import { formatNumber, parseNumber } from '../lib/produkty.js'
import { goBack, useFormScreen } from '../lib/nawigacja.js'
import BackButton from './BackButton.jsx'

// Ile kcal daje 1 g: białko i węgle po 4, tłuszcz 9
const MACROS = [
  { id: 'bialko', nazwa: 'Białko', kcalPerGram: 4, color: 'var(--macro-b)' },
  { id: 'tluszcz', nazwa: 'Tłuszcz', kcalPerGram: 9, color: 'var(--macro-t)' },
  { id: 'wegle', nazwa: 'Węglowodany', kcalPerGram: 4, color: 'var(--macro-w)' },
]

// Gotowe podziały kcal na makro (procenty: białko / tłuszcz / węgle)
const PRESETS = [
  { nazwa: 'Zrównoważony', procenty: { bialko: 25, tluszcz: 30, wegle: 45 } },
  { nazwa: 'Więcej białka', procenty: { bialko: 30, tluszcz: 30, wegle: 40 } },
  { nazwa: 'Mniej węgli', procenty: { bialko: 30, tluszcz: 40, wegle: 30 } },
]

const DEFAULT_PERCENTS = PRESETS[0].procenty

// Gramy z kcal i procentu, np. 2000 kcal × 25% ÷ 4 = 125 g białka
const toGrams = (kcal, percent, macro) => Math.round((kcal * percent) / 100 / macro.kcalPerGram)

// Procenty z zapisanych gramów (żeby przy ponownej edycji widzieć ten sam podział)
function percentsFromGoal(goal) {
  if (!goal?.kcal || MACROS.some((m) => goal[m.id] == null)) return DEFAULT_PERCENTS
  return Object.fromEntries(MACROS.map((m) => [m.id, Math.round(((goal[m.id] * m.kcalPerGram) / goal.kcal) * 100)]))
}

// Cele dzienne każdej osoby — do pasków postępu na planie.
// Wpisujesz kcal i podział w procentach, a gramy liczą się same.
// Zapis w dokumencie gospodarstwa: cele.<uid> = { kcal, bialko, tluszcz, wegle } (makro w gramach).
export default function GoalsForm({ household, householdId }) {
  useFormScreen()
  const people = household.czlonkowie.map((uid) => ({ uid, nazwa: household.osoby?.[uid] ?? 'Osoba' }))
  const [form, setForm] = useState(() =>
    Object.fromEntries(
      people.map((p) => {
        const goal = household.cele?.[p.uid]
        const percents = percentsFromGoal(goal)
        return [
          p.uid,
          {
            kcal: goal?.kcal?.toString() ?? '',
            ...Object.fromEntries(MACROS.map((m) => [m.id, String(percents[m.id])])),
          },
        ]
      }),
    ),
  )

  function update(uid, changes) {
    setForm({ ...form, [uid]: { ...form[uid], ...changes } })
  }

  const percentSum = (values) => MACROS.reduce((sum, m) => sum + (parseNumber(values[m.id]) ?? 0), 0)
  const allValid = people.every((p) => !parseNumber(form[p.uid].kcal) || percentSum(form[p.uid]) === 100)

  function handleSubmit(event) {
    event.preventDefault()
    if (!allValid) return
    const cele = Object.fromEntries(
      people.map((p) => {
        const values = form[p.uid]
        const kcal = parseNumber(values.kcal)
        if (!kcal) return [p.uid, null] // puste kcal = brak celu
        return [p.uid, { kcal, ...Object.fromEntries(MACROS.map((m) => [m.id, toGrams(kcal, parseNumber(values[m.id]), m)])) }]
      }),
    )
    updateDoc(doc(db, 'gospodarstwa', householdId), { cele }).catch(showError())
    goBack('wiecej')
  }

  return (
    <form onSubmit={handleSubmit}>
      <BackButton onClick={() => goBack('wiecej')} />
      <h1>Cele dzienne</h1>
      <p className="sub">Wpisz kcal i wybierz podział — gramy policzą się same. Puste kcal = bez celu.</p>

      {people.map((p) => {
        const values = form[p.uid]
        const kcal = parseNumber(values.kcal)
        const sum = percentSum(values)
        return (
          <section key={p.uid}>
            <h2 className="group-title">{p.nazwa}</h2>
            <div className="card goal-card">
              <label className="field">
                Kcal dziennie
                <input
                  className="input"
                  inputMode="numeric"
                  placeholder="np. 2000"
                  value={values.kcal}
                  onChange={(e) => update(p.uid, { kcal: e.target.value })}
                />
              </label>

              <p className="field-label">Podział</p>
              <div className="segmented preset-grid">
                {PRESETS.map((preset) => (
                  <button
                    key={preset.nazwa}
                    type="button"
                    className="btn btn-small"
                    aria-pressed={MACROS.every((m) => parseNumber(values[m.id]) === preset.procenty[m.id])}
                    onClick={() => update(p.uid, Object.fromEntries(MACROS.map((m) => [m.id, String(preset.procenty[m.id])])))}
                  >
                    {preset.nazwa}
                  </button>
                ))}
              </div>

              {MACROS.map((m) => {
                const percent = parseNumber(values[m.id]) ?? 0
                return (
                  <div key={m.id} className="goal-macro">
                    <span>
                      <i className="macro-dot" style={{ background: m.color }} /> {m.nazwa}
                    </span>
                    <label className="percent-input">
                      <input
                        className="input"
                        inputMode="numeric"
                        aria-label={`${m.nazwa} w procentach`}
                        value={values[m.id]}
                        onChange={(e) => update(p.uid, { [m.id]: e.target.value })}
                      />
                      %
                    </label>
                    <b>{kcal ? `${formatNumber(toGrams(kcal, percent, m), 0)} g` : '— g'}</b>
                  </div>
                )
              })}

              <p className={`goal-sum${sum !== 100 ? ' over' : ''}`}>
                {sum === 100 ? 'Razem 100% ✓' : `Razem ${formatNumber(sum, 0)}% — musi być 100%`}
              </p>
            </div>
          </section>
        )
      })}

      <div className="actions action-bar">
        <button type="submit" className="btn btn-primary" disabled={!allValid}>
          Zapisz
        </button>
        <button type="button" className="btn" onClick={() => goBack('wiecej')}>
          Anuluj
        </button>
      </div>
    </form>
  )
}
