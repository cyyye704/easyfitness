import { useState, type FormEvent } from 'react'
import type { MealType } from '../types'
import { mealLabels, mealTypes, parseFoodValues } from '../food/foodUtils'
import type { FoodValues } from '../food/foodUtils'

type Props = {
  initial?: FoodValues
  emptyNutrition?: boolean
  fixedMeal?: MealType
  submitLabel: string
  onSave: (food: FoodValues) => void
  onSaveNote?: (description: string, meal: MealType) => void
  onCancel?: () => void
}

export function FoodEditor({ initial, emptyNutrition, fixedMeal, submitLabel, onSave, onSaveNote, onCancel }: Props) {
  const [name, setName] = useState(initial?.name ?? '')
  const [calories, setCalories] = useState(initial && !emptyNutrition ? String(initial.calories) : '')
  const [protein, setProtein] = useState(initial && !emptyNutrition ? String(initial.protein) : '')
  const [selectedMeal, setSelectedMeal] = useState<MealType>(initial?.meal ?? 'unspecified')
  const [withNutrition, setWithNutrition] = useState(!onSaveNote)
  const [error, setError] = useState<string | null>(null)
  const meal = fixedMeal ?? selectedMeal

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!name.trim()) {
      setError('请写下这餐吃了什么。')
      return
    }
    if (!withNutrition && onSaveNote) {
      onSaveNote(name.trim(), meal)
    } else {
      const food = parseFoodValues(name, calories, protein, meal)
      if (!food) {
        setError('请填写有效的热量和蛋白质数值。')
        return
      }
      onSave(food)
    }
    setError(null)
    if (!initial) {
      setName('')
      setCalories('')
      setProtein('')
    }
  }

  return (
    <form className="food-editor" onSubmit={submit}>
      <label className="food-name-field"><span>{onSaveNote ? '吃了什么' : '食物名称'}</span>
        <input required maxLength={200} value={name} placeholder={onSaveNote ? '例如：食堂的番茄牛腩和一碗米饭' : '例如：鸡胸肉 100 克'}
        onChange={(event) => setName(event.target.value)} /></label>
      {fixedMeal === undefined && <label><span>餐次</span><select value={meal} onChange={(event) => setSelectedMeal(event.target.value as MealType)}>
        {mealTypes.map((value) => <option key={value} value={value}>{mealLabels[value]}</option>)}
      </select></label>}
      {onSaveNote && <button type="button" className="course-text-button nutrition-input-toggle"
        aria-expanded={withNutrition} onClick={() => { setWithNutrition(!withNutrition); setError(null) }}>
        {withNutrition ? '改为只记食物' : '填写热量和蛋白质'}
      </button>}
      {withNutrition && <>
        <label><span>热量 kcal</span><input required type="number" inputMode="decimal" min="0" max="100000" step="any"
          value={calories} onChange={(event) => setCalories(event.target.value)} /></label>
        <label><span>蛋白质 g</span><input required type="number" inputMode="decimal" min="0" max="10000" step="any"
          value={protein} onChange={(event) => setProtein(event.target.value)} /></label>
      </>}
      <div className="food-actions">
        <button type="submit" className="primary-button">{submitLabel}</button>
        {onCancel && <button type="button" className="secondary-button" onClick={onCancel}>取消</button>}
      </div>
      {error && <p className="ai-inline-error" role="alert">{error}</p>}
    </form>
  )
}
