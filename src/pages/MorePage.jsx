import { useEffect, useState } from 'react'
import { signOut } from 'firebase/auth'
import { doc, onSnapshot } from 'firebase/firestore'
import { auth, db } from '../lib/firebase.js'
import { navigate, useRoute } from '../lib/nawigacja.js'
import Icon from '../components/Icon.jsx'
import GoalsForm from '../components/GoalsForm.jsx'

// Zakładka „Więcej”: rzadziej używane rzeczy (produkty, cele dzienne, konto).
// #/wiecej/cele = formularz celów dziennych
export default function MorePage({ user, householdId }) {
  const [, subpage] = useRoute()
  const [household, setHousehold] = useState(null)

  useEffect(
    () => onSnapshot(doc(db, 'gospodarstwa', householdId), (snapshot) => setHousehold(snapshot.data())),
    [householdId],
  )

  if (subpage === 'cele') {
    if (!household) return <p>Ładowanie…</p>
    return <GoalsForm household={household} householdId={householdId} />
  }

  return (
    <>
      <h1>Więcej</h1>

      <div className="card">
        <button className="row" onClick={() => navigate('produkty')}>
          <span className="row-main">
            Produkty
            <small>Miejsca w sklepie, kategorie, „masz w domu?”</small>
          </span>
          <Icon name="dalej" size={20} />
        </button>
        <button className="row" onClick={() => navigate('wiecej/cele')}>
          <span className="row-main">
            Cele dzienne
            <small>kcal i makro każdej osoby — paski na planie</small>
          </span>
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
          <span className="row-main">
            {user.displayName}
            <small>{user.email}</small>
          </span>
        </div>
        <button className="row row-danger" onClick={() => signOut(auth)}>
          Wyloguj
        </button>
      </div>
    </>
  )
}
