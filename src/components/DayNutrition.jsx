import { formatNumber } from '../lib/produkty.js'
import { navigate } from '../lib/nawigacja.js'

const MACROS = [
  { id: 'bialko', nazwa: 'Białko' },
  { id: 'tluszcz', nazwa: 'Tłuszcz' },
  { id: 'wegle', nazwa: 'Węglowodany' },
]

// Pasek postępu: ile już zaplanowane względem celu. Ponad cel (z zapasem 5%) = czerwony.
function Bar({ value, goal }) {
  const percent = goal ? Math.min((value / goal) * 100, 100) : 0
  const over = goal && value > goal * 1.05
  return (
    <div className="track">
      <div className={`fill${over ? ' over' : ''}`} style={{ width: `${percent}%` }} />
    </div>
  )
}

// Kcal i makro dnia jednej osoby w stylu Fitatu: duży pasek kcal i trzy mniejsze dla makro.
// totals = suma z sumMacros(), goal = cel dzienny osoby ({ kcal, bialko, tluszcz, wegle }) albo brak.
export default function DayNutrition({ owner, totals, goal }) {
  const left = goal?.kcal ? goal.kcal - totals.kcal : null

  return (
    <div className="nutrition" style={{ '--c': owner.color }}>
      <div className="nutrition-head">
        <span className="owner">{owner.nazwa}</span>
        <span>
          <b>{formatNumber(totals.kcal, 0)}</b>
          {goal?.kcal ? ` / ${formatNumber(goal.kcal, 0)} kcal` : ' kcal'}
        </span>
      </div>
      {goal?.kcal && <Bar value={totals.kcal} goal={goal.kcal} />}
      {left != null && (
        <p className={`nutrition-left${left < 0 ? ' over' : ''}`}>
          {left >= 0 ? `zostało ${formatNumber(left, 0)} kcal` : `${formatNumber(-left, 0)} kcal ponad cel`}
          {totals.missing > 0 && ` · bez kcal: ${totals.missing}`}
        </p>
      )}

      <div className="macro-bars">
        {MACROS.map((m) => (
          <div key={m.id} className="macro">
            <small>{m.nazwa}</small>
            {goal?.[m.id] ? <Bar value={totals[m.id]} goal={goal[m.id]} /> : null}
            <span>
              {formatNumber(totals[m.id], 0)}
              {goal?.[m.id] ? ` / ${formatNumber(goal[m.id], 0)}` : ''} g
            </span>
          </div>
        ))}
      </div>

      {!goal?.kcal && (
        <button className="link-btn nutrition-set" onClick={() => navigate('wiecej/cele')}>
          Ustaw cel dzienny, żeby widzieć paski
        </button>
      )}
    </div>
  )
}
