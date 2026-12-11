import { formatNumber } from '../lib/produkty.js'
import { navigate } from '../lib/nawigacja.js'

// Każde makro ma stały kolor (zmienne CSS w index.css), jak w aplikacjach dietetycznych
const MACROS = [
  { id: 'bialko', nazwa: 'Białko', color: 'var(--macro-b)' },
  { id: 'tluszcz', nazwa: 'Tłuszcz', color: 'var(--macro-t)' },
  { id: 'wegle', nazwa: 'Węgle', color: 'var(--macro-w)' },
]

// Ponad cel z zapasem 5% = czerwony
const isOver = (value, goal) => goal && value > goal * 1.05

// Pierścień kcal: obwód koła to 2πr; zamalowana część = ułamek celu
const RADIUS = 52
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

function KcalRing({ kcal, goal }) {
  const share = goal ? Math.min(kcal / goal, 1) : 0
  const left = goal ? goal - kcal : null
  return (
    <svg className="kcal-ring" viewBox="0 0 120 120" role="img" aria-label={`${formatNumber(kcal, 0)} kcal${goal ? ` z ${goal}` : ''}`}>
      <circle cx="60" cy="60" r={RADIUS} className="ring-track" />
      {share > 0 && (
        <circle
          cx="60"
          cy="60"
          r={RADIUS}
          className={`ring-fill${isOver(kcal, goal) ? ' over' : ''}`}
          strokeDasharray={`${share * CIRCUMFERENCE} ${CIRCUMFERENCE}`}
          transform="rotate(-90 60 60)"
        />
      )}
      {left == null ? (
        <>
          <text x="60" y="58" className="ring-big">{formatNumber(kcal, 0)}</text>
          <text x="60" y="76" className="ring-small">kcal</text>
        </>
      ) : (
        <>
          <text x="60" y="58" className="ring-big">{formatNumber(Math.abs(left), 0)}</text>
          <text x="60" y="76" className="ring-small">{left >= 0 ? 'zostało kcal' : 'kcal za dużo'}</text>
        </>
      )}
    </svg>
  )
}

// Kcal i makro dnia jednej osoby: pierścień kcal i trzy kolorowe paski makro.
// totals = suma z sumMacros(), goal = cel dzienny osoby ({ kcal, bialko, tluszcz, wegle }) albo brak.
// compact — węższa wersja (pierścień nad paskami), gdy dwie osoby są obok siebie.
export default function DayNutrition({ owner, totals, goal, compact = false }) {
  return (
    <div className={`nutrition${compact ? ' compact' : ''}`}>
      <KcalRing kcal={totals.kcal} goal={goal?.kcal} />
      <div className="nutrition-side">
        <p className="nutrition-who" style={{ color: owner.color }}>
          {owner.nazwa}
          <span>
            {formatNumber(totals.kcal, 0)}
            {goal?.kcal ? ` / ${formatNumber(goal.kcal, 0)}` : ''} kcal
          </span>
        </p>
        {MACROS.map((m) => {
          const value = totals[m.id]
          const target = goal?.[m.id]
          return (
            <div key={m.id} className="macro">
              <div className="macro-row">
                <span>
                  <i className="macro-dot" style={{ background: m.color }} /> {m.nazwa}
                </span>
                <span className="macro-value">
                  {formatNumber(value, 0)}
                  {target ? `/${formatNumber(target, 0)}` : ''} g
                </span>
              </div>
              {target ? (
                <div className="track">
                  <div
                    className={`fill${isOver(value, target) ? ' over' : ''}`}
                    style={{ width: `${Math.min((value / target) * 100, 100)}%`, background: isOver(value, target) ? undefined : m.color }}
                  />
                </div>
              ) : null}
            </div>
          )
        })}
        {totals.missing > 0 && <p className="nutrition-note">bez kcal: {totals.missing}</p>}
        {!goal?.kcal && (
          <button className="link-btn nutrition-note" onClick={() => navigate('wiecej/cele')}>
            Ustaw cel dzienny
          </button>
        )}
      </div>
    </div>
  )
}
