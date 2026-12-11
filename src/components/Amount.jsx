import { formatAmount } from '../lib/lista.js'
import { packageLabel } from '../lib/produkty.js'

// Ilość pozycji na liście (po prawej stronie wiersza).
// Gdy produkt ma opakowanie (np. puszka 400 g): duże „6 puszek”, pod spodem mniejsze „2100 g”.
// homeHint — dopisek „masz w domu?” pod ilością.
export default function Amount({ item, product, homeHint = false }) {
  const amount = formatAmount(item.ilosc, item.jednostka)
  const packs = packageLabel(item.ilosc, item.jednostka, product)
  return (
    <span className="qty">
      {packs ?? amount}
      {packs && <small>{amount}</small>}
      {homeHint && <small>masz w domu?</small>}
    </span>
  )
}
