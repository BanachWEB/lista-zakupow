import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth'
import { auth } from '../lib/firebase.js'
import { showError } from '../lib/komunikaty.js'

export default function LoginScreen() {
  function handleLogin() {
    // Otwiera okienko Google; po zalogowaniu Firebase sam powiadomi App.jsx
    signInWithPopup(auth, new GoogleAuthProvider()).catch(showError('Nie udało się zalogować'))
  }

  return (
    <main className="wrap">
      <h1>Lista zakupów</h1>
      <p className="sub">Nasze posiłki, plan tygodnia i wspólna lista do sklepu.</p>
      <button className="btn btn-primary" onClick={handleLogin}>
        Zaloguj przez Google
      </button>
    </main>
  )
}
