import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth'
import { auth } from '../lib/firebase.js'

export default function LoginScreen() {
  function handleLogin() {
    // Otwiera okienko Google; po zalogowaniu Firebase sam powiadomi App.jsx
    signInWithPopup(auth, new GoogleAuthProvider()).catch((error) => {
      alert('Nie udało się zalogować: ' + error.message)
    })
  }

  return (
    <main>
      <h1>Lista zakupów</h1>
      <button onClick={handleLogin}>Zaloguj przez Google</button>
    </main>
  )
}
