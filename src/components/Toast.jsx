import { useEffect } from 'react'

// Krótki komunikat przy dolnej krawędzi, np. „Odhaczono: Pomidory · Cofnij”.
// Znika sam: zwykły po 4 s (dłużej zasłaniał przyciski na dole ekranu), błąd po 9 s (żeby dało się go przeczytać).
// key w rodzicu = każdy nowy komunikat liczy czas od nowa.
export default function Toast({ message, actionLabel, onAction, onClose, error = false, duration = error ? 9000 : 4000 }) {
  useEffect(() => {
    const timer = setTimeout(onClose, duration)
    return () => clearTimeout(timer)
  }, [onClose, duration])

  return (
    <div className={error ? 'toast error' : 'toast'} role={error ? 'alert' : 'status'}>
      <span>{message}</span>
      {actionLabel && (
        <button
          type="button"
          onClick={() => {
            onAction()
            onClose()
          }}
        >
          {actionLabel}
        </button>
      )}
    </div>
  )
}
