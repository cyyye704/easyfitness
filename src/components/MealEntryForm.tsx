import type { FoodValues } from '../food/foodUtils'
import type { MealType } from '../types'
import { FoodEditor } from './FoodEditor'

type Props = {
  meal?: MealType
  onAddFood: (values: FoodValues) => void
  onAddNote: (description: string, meal: MealType) => void
}

export function MealEntryForm({ meal, onAddFood, onAddNote }: Props) {
  return <FoodEditor fixedMeal={meal} submitLabel="添加饮食" onSave={onAddFood} onSaveNote={onAddNote} />
}
