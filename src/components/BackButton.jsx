import Icon from './Icon.jsx'

// Przycisk powrotu na górze ekranu: „‹ Cofnij”.
// Bez ramki, w kolorze akcentu — jak w aplikacjach na telefon. Pole dotyku duże (44 px).
export default function BackButton({ onClick }) {
  return (
    <button type="button" className="back-btn" onClick={onClick}>
      <Icon name="wstecz" size={22} />
      Cofnij
    </button>
  )
}
