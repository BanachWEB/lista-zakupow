import { useEffect, useState } from 'react'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { collection, getDocs, query, where } from 'firebase/firestore'
import { auth, db } from './lib/firebase.js'
import LoginScreen from './components/LoginScreen.jsx'
import RecipesPage from './pages/RecipesPage.jsx'
import ProductsPage from './pages/ProductsPage.jsx'
import PlanPage from './pages/PlanPage.jsx'

// Zakładki w dolnym menu (Lista dojdzie w etapie 4)
const PAGES = [
  { id: 'plan', nazwa: 'Plan' },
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
      .then((households) => setHouseholdId(households.empty ? null : households.docs[0].id))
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
      {householdId && page === 'plan' && <PlanPage householdId={householdId} />}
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
