import { useEffect, useState } from 'react'
import { signOut } from 'firebase/auth'
import { doc, onSnapshot } from 'firebase/firestore'
import { auth, db } from '../lib/firebase.js'
import { navigate, useRoute } from '../lib/nawigacja.js'
import Icon from '../components/Icon.jsx'
import GoalsForm from '../components/GoalsForm.jsx'
import PersonalizationForm from '../components/PersonalizationForm.jsx'

// Zakładka „Więcej”: rzadziej używane rzeczy (produkty, cele dzienne, personalizacja, konto).
// #/wiecej/cele = formularz celów dziennych, #/wiecej/personalizacja = wybór koloru
export default function MorePage({ user, householdId }) {
  const [, subpage] = useRoute()
  const [household, setHousehold] = useState(null)
  const [error, setError] = useState(null)

  useEffect(
    () =>
      onSnapshot(
        doc(db, 'gospodarstwa', householdId),
        (snapshot) => setHousehold(snapshot.data()),
        (e) => setError(e.message),
      ),
    [householdId],
  )

  // Cele i Personalizacja potrzebują gospodarstwa — przy błędzie komunikat zamiast wiecznego „Ładowanie…”
  if (error && (subpage === 'cele' || subpage === 'personalizacja')) return <p>Błąd: {error}</p>

  if (subpage === 'cele') {
    if (!household) return <p>Ładowanie…</p>
    return <GoalsForm household={household} householdId={householdId} />
  }

  if (subpage === 'personalizacja') {
    if (!household) return <p>Ładowanie…</p>
    return <PersonalizationForm household={household} householdId={householdId} userId={user.uid} />
  }

  return (
    <>
      <h1>Więcej</h1>

      <div className="card">
        <button className="row" onClick={() => navigate('produkty')}>
          <span className="group-tile" style={{ '--c': 'var(--green)' }} aria-hidden="true">
            🥕
          </span>
          <span className="row-main">Produkty</span>
          <Icon name="dalej" size={20} />
        </button>
        <button className="row" onClick={() => navigate('wiecej/cele')}>
          <span className="group-tile" style={{ '--c': 'var(--macro-w)' }} aria-hidden="true">
            🎯
          </span>
          <span className="row-main">Cele dzienne</span>
          <Icon name="dalej" size={20} />
        </button>
        <button className="row" onClick={() => navigate('wiecej/personalizacja')}>
          <span className="group-tile" style={{ '--c': 'var(--macro-b)' }} aria-hidden="true">
            🎨
          </span>
          <span className="row-main">Personalizacja</span>
          <Icon name="dalej" size={20} />
        </button>
      </div>

      <p className="group-title">Konto</p>
      <div className="card">
        <div className="row">
          {user.photoURL ? (
            <img className="avatar" src={user.photoURL} alt="" referrerPolicy="no-referrer" />
          ) : (
            <span className="avatar">{user.displayName?.[0] ?? '?'}</span>
          )}
          <span className="row-main">{user.displayName}</span>
        </div>
        <button className="row row-danger" onClick={() => signOut(auth)}>
          Wyloguj
        </button>
      </div>
    </>
  )
}
