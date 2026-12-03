import { useEffect, useState } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { collection, getDocs, query, updateDoc, where } from 'firebase/firestore'
import { auth, db } from './lib/firebase.js'
import LoginScreen from './components/LoginScreen.jsx'
import RecipesPage from './pages/RecipesPage.jsx'
import ProductsPage from './pages/ProductsPage.jsx'
import PlanPage from './pages/PlanPage.jsx'
import ListPage from './pages/ListPage.jsx'

// Zakładki w dolnym menu
const PAGES = [
  { id: 'plan', nazwa: 'Plan' },
  { id: 'lista', nazwa: 'Lista' },
  { id: 'przepisy', nazwa: 'Przepisy' },
  { id: 'produkty', nazwa: 'Produkty' },
]

export default function App() {
  // undefined = jeszcze sprawdzamy, null = niezalogowany, obiekt = zalogowany użytkownik
  const [user, setUser] = useState(undefined)
  // undefined = jeszcze szukamy, null = brak gospodarstwa, tekst = id gospodarstwa
  const [householdId, setHouseholdId] = useState(undefined)
  const [error, setError] = useState(null)
  const [page, setPage] = useState('plan')

  useEffect(() => {
    // Firebase woła tę funkcję przy starcie i przy każdym zalogowaniu/wylogowaniu
    const stopListening = onAuthStateChanged(auth, setUser)
    return stopListening
  }, [])

  useEffect(() => {
    if (!user) return
    // Szukamy gospodarstwa, na którego liście członków jest zalogowana osoba
    getDocs(query(collection(db, 'gospodarstwa'), where('czlonkowie', 'array-contains', user.uid)))
      .then((households) => {
        if (households.empty) return setHouseholdId(null)
        const household = households.docs[0]
        setHouseholdId(household.id)

        // Imię do planu: jeśli w gospodarstwie jest jeszcze zastępcze („Ja”, „Partnerka”),
        // wpisujemy imię z konta Google. Zapis „osoby.<uid>” zmienia tylko to jedno pole mapy.
        const currentName = household.data().osoby?.[user.uid]
        const firstName = user.displayName?.split(' ')[0]
        if (firstName && (!currentName || currentName === 'Ja' || currentName === 'Partnerka')) {
          updateDoc(household.ref, { [`osoby.${user.uid}`]: firstName }).catch(() => {})
        }
      })
      .catch((e) => setError(e.message))
  }, [user])

  if (user === undefined) return <p className="wrap">Ładowanie…</p>
  if (user === null) return <LoginScreen />

  return (
    <main className="wrap">
      <div className="topbar">
        <span>{user.displayName}</span>
        <button className="btn" onClick={() => signOut(auth)}>
          Wyloguj
        </button>
      </div>
      {error && <p>Błąd dostępu do bazy: {error}</p>}
      {householdId === undefined && !error && <p>Ładowanie…</p>}
      {householdId === null && <p>Nie należysz do żadnego gospodarstwa.</p>}
      {householdId && page === 'plan' && <PlanPage householdId={householdId} userId={user.uid} />}
      {householdId && page === 'lista' && <ListPage householdId={householdId} userId={user.uid} />}
      {householdId && page === 'przepisy' &&<RecipesPage householdId={householdId} />}
      {householdId && page === 'produkty' && <ProductsPage householdId={householdId} />}

      {householdId && (
        <nav className="bottom-nav">
          {PAGES.map((p) => (
            <button key={p.id} aria-current={page === p.id ? 'page' : undefined} onClick={() => setPage(p.id)}>
              {p.nazwa}
            </button>
          ))}
        </nav>
      )}
    </main>
  )
}
