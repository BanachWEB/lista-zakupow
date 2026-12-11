import { useEffect, useLayoutEffect, useRef } from 'react'

// Panel wysuwany od dołu, nad bieżącym ekranem (łatwiej sięgnąć kciukiem niż do nowego ekranu).
// Zamyka się: stuknięciem w przyciemnione tło, przeciągnięciem uchwytu w dół, klawiszem Esc,
// a także przyciskiem „Wstecz” w telefonie (panel ma własny adres, np. #/plan/<data>/<posiłek>/nowy).
export default function Sheet({ label, onClose, children }) {
  const dragStart = useRef(null)
  const sheetRef = useRef(null)

  // Na czas panelu ekran pod spodem się nie przewija (i App.jsx nie przewija go na górę)
  useLayoutEffect(() => {
    document.body.classList.add('sheet-open')
    return () => document.body.classList.remove('sheet-open')
  }, [])

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // Przeciąganie uchwytu: panel jedzie za palcem; puszczony niżej niż 100 px — zamyka się
  function onTouchStart(e) {
    dragStart.current = e.touches[0].clientY
  }
  function onTouchMove(e) {
    if (dragStart.current == null) return
    const dy = Math.max(0, e.touches[0].clientY - dragStart.current)
    sheetRef.current.style.transform = `translateY(${dy}px)`
  }
  function onTouchEnd(e) {
    if (dragStart.current == null) return
    const dy = e.changedTouches[0].clientY - dragStart.current
    dragStart.current = null
    sheetRef.current.style.transform = ''
    if (dy > 100) onClose()
  }

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div
        ref={sheetRef}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="sheet-handle"
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
          aria-hidden="true"
        >
          <span />
        </div>
        {children}
      </div>
    </div>
  )
}
