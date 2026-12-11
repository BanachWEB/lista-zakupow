import { MEALS } from '../lib/plan.js'

// Filtr przepisów po rodzaju posiłku (pole przepisu `posilki`, np. ['obiad', 'kolacja']).
// value: 'wszystkie', id posiłku z MEALS, 'praca' (nadaje się do pracy) albo 'bez' (bez rodzaju — gdy showUntagged).
export default function MealFilter({ value, onChange, showUntagged = false }) {
  const options = [
    { id: 'wszystkie', nazwa: 'Wszystkie' },
    ...MEALS,
    { id: 'praca', nazwa: 'Do pracy' },
    ...(showUntagged ? [{ id: 'bez', nazwa: 'Bez rodzaju' }] : []),
  ]
  return (
    <div className="segmented meal-filter">
      {options.map((o) => (
        <button key={o.id} type="button" className="btn btn-small" aria-pressed={value === o.id} onClick={() => onChange(o.id)}>
          {o.nazwa}
        </button>
      ))}
    </div>
  )
}
