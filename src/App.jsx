import { useEffect, useLayoutEffect, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { collection, getDocs, query, updateDoc, where } from 'firebase/firestore'
import { auth, db } from './lib/firebase.js'
import LoginScreen from './components/LoginScreen.jsx'
import RecipesPage from './pages/RecipesPage.jsx'
import ProductsPage from './pages/ProductsPage.jsx'
import PlanPage from './pages/PlanPage.jsx'
import ListPage from './pages/ListPage.jsx'
import MorePage from './pages/MorePage.jsx'
import Icon from './components/Icon.jsx'
import Toast from './components/Toast.jsx'
import { closeMessage, useMessage } from './lib/komunikaty.js'
import { currentPath, navigate, savedScroll, useRoute } from './lib/nawigacja.js'

// Zakładki w dolnym menu. Produkty są w „Więcej” (rzadziej używane), więc wtedy podświetla się „Więcej”.
const TABS = [
  { id: 'plan', nazwa: 'Plan' },
  { id: 'lista', nazwa: 'Lista' },
  { id: 'przepisy', nazwa: 'Przepisy' },
  { id: 'wiecej', nazwa: 'Więcej', pages: ['wiecej', 'produkty'] },
]
const PAGE_IDS = ['plan', 'lista', 'przepisy', 'wiecej', 'produkty']

export default function App() {
  // undefined = jeszcze sprawdzamy, null = niezalogowany, obiekt = zalogowany użytkownik
  const [user, setUser] = useState(undefined)
  // undefined = jeszcze szukamy, null = brak gospodarstwa, tekst = id gospodarstwa
  const [householdId, setHouseholdId] = useState(undefined)
  const [error, setError] = useState(null)
  // Ekran z adresu po „#” (np. #/przepisy/frittata) — patrz lib/nawigacja.js
  const route = useRoute()
  const page = PAGE_IDS.includes(route[0]) ? route[0] : 'plan'
  const path = route.join('/')

  // Po zmianie ekranu: powrót „Wstecz” wraca do zapamiętanego miejsca listy, nowy ekran — na górę.
  // useLayoutEffect działa przed narysowaniem ekranu, więc nie widać przeskoku.
  useLayoutEffect(() => {
    // Panel od dołu (Sheet) otwarty nad ekranem — ekranu pod spodem nie przewijamy.
    // Wyjątek: powrót do panelu z innego ekranu (np. po dodaniu nowego dania) — wtedy jest zapamiętana pozycja.
    const saved = savedScroll(currentPath(), null)
    if (saved === null && document.body.classList.contains('sheet-open')) return
    window.scrollTo(0, saved ?? 0)
  }, [path])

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

  return (
    <>
      <Screen user={user} householdId={householdId} error={error} page={page} path={path} />
      <Messages />
    </>
  )
}

// Bieżący komunikat (lib/komunikaty.js); key = każdy nowy komunikat liczy czas od nowa
function Messages() {
  const message = useMessage()
  if (!message) return null
  return (
    <Toast
      key={message.id}
      message={message.message}
      actionLabel={message.actionLabel}
      onAction={message.onAction}
      error={message.error}
      onClose={closeMessage}
    />
  )
}

function Screen({ user, householdId, error, page, path }) {
  if (user === undefined) return <LoginScreen loading />
  if (user === null) return <LoginScreen />
  // Zanim znajdziemy gospodarstwo — ten sam ekran startowy zamiast pustej strony z menu
  if (householdId === undefined && !error) return <LoginScreen loading />
  if (householdId === null) return <LoginScreen message="To konto nie należy do żadnego gospodarstwa." />

  return (
    <main className="wrap">
      {error && <p>Błąd dostępu do bazy: {error}</p>}
      {/* key={page} = przy zmianie zakładki ekran lekko się pojawia (animacja w .screen-in) */}
      <div key={page} className="screen-in">
      {householdId && page === 'plan' && <PlanPage householdId={householdId} userId={user.uid} />}
      {householdId && page === 'lista' && <ListPage householdId={householdId} userId={user.uid} />}
      {householdId && page === 'przepisy' && <RecipesPage householdId={householdId} />}
      {householdId && page === 'produkty' && <ProductsPage householdId={householdId} />}
      {householdId && page === 'wiecej' && <MorePage user={user} householdId={householdId} />}
      </div>

      {householdId && (
        <nav className="bottom-nav">
          {TABS.map((tab) => {
            const active = (tab.pages ?? [tab.id]).includes(page)
            return (
              <button
                key={tab.id}
                aria-current={active ? 'page' : undefined}
                // Stuknięcie w aktywną zakładkę wraca na jej główny ekran (np. z podglądu przepisu do listy)
                onClick={() => (path !== tab.id ? navigate(tab.id) : window.scrollTo({ top: 0, behavior: 'smooth' }))}
              >
                <span className="nav-icon">
                  <Icon name={tab.id} />
                </span>
                {tab.nazwa}
              </button>
            )
          })}
        </nav>
      )}
    </main>
  )
}
