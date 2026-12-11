import { signOut } from 'firebase/auth'
import { auth } from '../lib/firebase.js'
import { navigate } from '../lib/nawigacja.js'
import Icon from '../components/Icon.jsx'

// Zakładka „Więcej”: rzadziej używane rzeczy (produkty, konto).
export default function MorePage({ user }) {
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
