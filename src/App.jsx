import { useEffect, useState } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { collection, getCountFromServer, getDocs, query, where } from 'firebase/firestore'
import { auth, db } from './lib/firebase.js'
import LoginScreen from './components/LoginScreen.jsx'

export default function App() {
  // undefined = jeszcze sprawdzamy, null = niezalogowany, obiekt = zalogowany użytkownik
  const [user, setUser] = useState(undefined)
  // Tymczasowo: nazwa gospodarstwa i liczba produktów, żeby sprawdzić dostęp do bazy
  const [householdInfo, setHouseholdInfo] = useState('Szukam gospodarstwa…')

  useEffect(() => {
    // Firebase woła tę funkcję przy starcie i przy każdym zalogowaniu/wylogowaniu
    const stopListening = onAuthStateChanged(auth, setUser)
    return stopListening
  }, [])

  useEffect(() => {
    if (!user) return

    async function loadHousehold() {
      // Szukamy gospodarstwa, na którego liście członków jest zalogowana osoba
      const households = await getDocs(
        query(collection(db, 'gospodarstwa'), where('czlonkowie', 'array-contains', user.uid)),
      )
      if (households.empty) {
        setHouseholdInfo('Nie należysz do żadnego gospodarstwa.')
        return
      }
      const household = households.docs[0]
      const products = await getCountFromServer(collection(household.ref, 'produkty'))
      setHouseholdInfo(`Gospodarstwo: ${household.data().nazwa} · ${products.data().count} produktów`)
    }

    loadHousehold().catch((error) => setHouseholdInfo('Błąd dostępu do bazy: ' + error.message))
  }, [user])

  if (user === undefined) return <p>Ładowanie…</p>
  if (user === null) return <LoginScreen />

  return (
    <main>
      <h1>Lista zakupów</h1>
      <p>Cześć, {user.displayName}!</p>
      <p>{householdInfo}</p>
      <button onClick={() => signOut(auth)}>Wyloguj</button>
    </main>
  )
}
