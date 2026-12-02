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
      <h1>Koteczku!!!!</h1>
      <h2>Tworzę projekt i potrzebuję drugiego użytkowanika. Zalogujesz się tutaj na dole przy pomocy Google?</h2>
      <button onClick={handleLogin}>Zaloguj przez Google</button>
    </main>
  )
}
