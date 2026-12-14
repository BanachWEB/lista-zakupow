import Sheet from './Sheet.jsx'
import { formatAmount } from '../lib/lista.js'

// Panel „Zakończ zakupy”, gdy nie wszystko jest odhaczone: co zrobić z brakującymi rzeczami.
// „Dokupię później” — przenieś je na inną otwartą listę albo na nową; „Nie kupujemy” — zakończ bez nich.
export default function FinishListSheet({ missing, otherLists, onMove, onSkip, onClose }) {
  return (
    <Sheet label="Zakończ zakupy" onClose={onClose}>
      <div className="sheet-head">
        <div>
          <h2>Zakończ zakupy</h2>
          <p className="sub">Nie odhaczone: {missing.length}</p>
        </div>
        <button className="round-add" aria-label="Zamknij" onClick={onClose}>
          ✕
        </button>
      </div>

      <div className="card">
        {missing.map((item) => (
          <div key={item.id} className="row">
            <span className="row-main">{item.nazwa}</span>
            <span className="sub">{formatAmount(item.ilosc, item.jednostka)}</span>
          </div>
        ))}
      </div>

      <p className="field-label">Dokupię później — przenieś na listę:</p>
      <div className="finish-choices">
        {otherLists.map((list) => (
          <button key={list.id} className="btn" onClick={() => onMove(list)}>
            {list.nazwa}
          </button>
        ))}
        <button className="btn" onClick={() => onMove(null)}>
          ＋ Nowa lista „Do dokupienia”
        </button>
      </div>
      <p className="sub">Dania, do których brakuje tych rzeczy, dostaną ✓ dopiero po ich kupieniu.</p>

      <p className="field-label">Nie kupujemy (np. zamiennik albo bez tego):</p>
      <div className="finish-choices">
        <button className="btn" onClick={onSkip}>
          Zakończ bez nich
        </button>
      </div>
    </Sheet>
  )
}
