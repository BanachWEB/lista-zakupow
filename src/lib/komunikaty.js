import { useSyncExternalStore } from 'react'

// Komunikaty na dole ekranu zamiast okienek przeglądarki (alert/confirm), bez biblioteki.
// Wołasz showMessage() z dowolnego miejsca; <Messages /> w App.jsx rysuje bieżący komunikat.
// Komunikat zostaje widoczny także po zmianie ekranu (np. „Usunięto przepis · Cofnij” po powrocie do listy).

let current = null // { id, message, actionLabel, onAction, error }
const listeners = new Set()

function setCurrent(value) {
  current = value
  listeners.forEach((listener) => listener())
}

// showMessage('Usunięto: Pomidory', { undo: () => ... }) — z przyciskiem „Cofnij”
export function showMessage(message, { undo } = {}) {
  setCurrent({ id: Date.now(), message, actionLabel: undo ? 'Cofnij' : null, onAction: undo })
}

// Do .catch(...) przy zapisie: showError('Nie udało się zapisać')(błąd)
export function showError(prefix = 'Nie udało się zapisać') {
  return (e) => setCurrent({ id: Date.now(), message: `${prefix}: ${e.message}`, error: true })
}

export function closeMessage() {
  setCurrent(null)
}

// React „słucha” zmian komunikatu (jak useState, ale wspólne dla całej aplikacji)
export function useMessage() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current,
  )
}
