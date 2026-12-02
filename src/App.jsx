import { useEffect, useState } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { auth } from './lib/firebase.js'
import LoginScreen from './components/LoginScreen.jsx'

export default function App() {
  // undefined = jeszcze sprawdzamy, null = niezalogowany, obiekt = zalogowany użytkownik
  const [user, setUser] = useState(undefined)

  useEffect(() => {
    // Firebase woła tę funkcję przy starcie i przy każdym zalogowaniu/wylogowaniu
    const stopListening = onAuthStateChanged(auth, setUser)
    return stopListening
  }, [])

  if (user === undefined) return <p>Ładowanie…</p>
  if (user === null) return <LoginScreen />

  return (
    <main>
      <h1>Lista zakupów</h1>
      <p>Cześć, {user.displayName}!</p>
      <button onClick={() => signOut(auth)}>Wyloguj</button>
    </main>
  )
}
