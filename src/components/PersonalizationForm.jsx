import { useState } from 'react'
import { doc, updateDoc } from 'firebase/firestore'
import { db } from '../lib/firebase.js'
import { showError } from '../lib/komunikaty.js'
import { goBack } from '../lib/nawigacja.js'
import { PERSON_COLORS, personColorId } from '../lib/plan.js'
import { THEMES, currentTheme, setTheme } from '../lib/motyw.js'
import BackButton from './BackButton.jsx'

// Personalizacja zalogowanej osoby. Każda zmiana zapisuje się od razu (bez „Zapisz”).
// W gospodarstwie, tylko pole tej osoby (np. „kolory.<uid>”) — ustawień drugiej osoby nie ruszamy:
//   osoby.<uid>      — imię na planie
//   kolory.<uid>     — kolor na planie
//   widokPlanu.<uid> — 'ja' albo 'wszyscy' (który widok planu na start)
// Motyw jest w pamięci telefonu (lib/motyw.js).
export default function PersonalizationForm({ household, householdId, userId }) {
  const savedName = household.osoby?.[userId] ?? ''
  const [name, setName] = useState(savedName)
  const [theme, setThemeState] = useState(currentTheme)
  const myColor = personColorId(household, userId)
  const planView = household.widokPlanu?.[userId] ?? 'wszyscy'
  // Kolor → inicjał osoby, która go ma (oprócz mnie)
  const takenBy = Object.fromEntries(
    household.czlonkowie
      .filter((uid) => uid !== userId)
      .map((uid) => [personColorId(household, uid), (household.osoby?.[uid] ?? '?')[0]]),
  )

  function save(field, value) {
    updateDoc(doc(db, 'gospodarstwa', householdId), { [`${field}.${userId}`]: value }).catch(showError())
  }

  // Imię zapisujemy po wyjściu z pola; puste = wracamy do poprzedniego
  function saveName() {
    const trimmed = name.trim()
    if (!trimmed) return setName(savedName)
    if (trimmed !== savedName) save('osoby', trimmed)
  }

  function chooseTheme(id) {
    setTheme(id)
    setThemeState(id)
  }

  return (
    <>
      <BackButton onClick={() => goBack('wiecej')} />
      <h1>Personalizacja</h1>

      <p className="group-title">Imię na planie</p>
      <div className="card pick-card">
        <input
          className="input"
          aria-label="Imię na planie"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={saveName}
          // Enter = koniec wpisywania (zapis przy wyjściu z pola)
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          enterKeyHint="done"
        />
      </div>

      <p className="group-title">Twój kolor</p>
      <div className="card pick-card">
        {/* Kolor drugiej osoby jest wyłączony (z jej inicjałem), żeby na planie dało się Was odróżnić */}
        <div className="color-grid">
          {PERSON_COLORS.map((c) => (
            <button
              key={c.id}
              type="button"
              className="color-swatch"
              style={{ '--c': c.value }}
              aria-pressed={myColor === c.id}
              aria-label={takenBy[c.id] ? `${c.nazwa} (zajęty)` : c.nazwa}
              disabled={Boolean(takenBy[c.id])}
              onClick={() => save('kolory', c.id)}
            >
              {myColor === c.id ? '✓' : takenBy[c.id]}
            </button>
          ))}
        </div>
      </div>

      <p className="group-title">Plan na start</p>
      <div className="card pick-card">
        <div className="segmented">
          {[
            { id: 'ja', nazwa: 'Mój' },
            { id: 'wszyscy', nazwa: 'Oboje' },
          ].map((v) => (
            <button
              key={v.id}
              type="button"
              className="btn"
              aria-pressed={planView === v.id}
              onClick={() => save('widokPlanu', v.id)}
            >
              {v.nazwa}
            </button>
          ))}
        </div>
      </div>

      <p className="group-title">Motyw (na tym telefonie)</p>
      <div className="card pick-card">
        <div className="segmented">
          {THEMES.map((t) => (
            <button key={t.id} type="button" className="btn" aria-pressed={theme === t.id} onClick={() => chooseTheme(t.id)}>
              {t.nazwa}
            </button>
          ))}
        </div>
      </div>
    </>
  )
}
