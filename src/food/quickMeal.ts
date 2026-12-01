import type { DailyRecord, FoodItem, MealType, UnestimatedMeal } from '../types.ts'
import { createUnestimatedMealId } from '../utils.ts'
import { appendFoods, normalizeMeal, scaleFoods, type FoodValues } from './foodUtils.ts'

export function mealForHour(hour: number): MealType {
  if (hour >= 5 && hour < 11) return 'breakfast'
  if (hour >= 11 && hour < 15) return 'lunch'
  if (hour >= 17 && hour < 22) return 'dinner'
  return 'snack'
}

export type CopyItem =
  | { kind: 'food'; food: FoodValues }
  | { kind: 'note'; note: Pick<UnestimatedMeal, 'description' | 'reason'> }

export function findRecentMeal(records: Record<string, DailyRecord>, beforeDate: string, meal: MealType) {
  let latest: { date: string; items: CopyItem[] } | null = null
  for (const record of Object.values(records)) {
    if (record.date >= beforeDate || (latest && record.date <= latest.date)) continue
    const items: CopyItem[] = []
    for (const food of record.foods) {
      if (normalizeMeal(food.meal) === meal) items.push({ kind: 'food', food })
    }
    for (const note of record.unestimatedMeals) {
      if (normalizeMeal(note.meal) === meal) items.push({ kind: 'note', note })
    }
    if (items.length) latest = { date: record.date, items }
  }
  return latest
}

export type CopyRow = { item: CopyItem; selected: boolean; servings: string }

export function appendMealCopy(record: DailyRecord, meal: MealType, rows: CopyRow[]): DailyRecord | null {
  const foods: FoodItem[] = []
  const notes: UnestimatedMeal[] = []
  for (const { item, selected, servings } of rows) {
    if (!selected) continue
    const amount = Number(servings)
    if (!Number.isFinite(amount) || amount <= 0 || amount > 100) return null
    if (item.kind === 'food') {
      const [scaled] = scaleFoods([item.food], amount, meal)
      if (!scaled) return null
      foods.push(scaled)
    } else {
      const { description, reason } = item.note
      notes.push({
        id: createUnestimatedMealId(), meal, reason,
        description: amount === 1 ? description : `${description} × ${amount} 份`,
      })
    }
  }
  if (!foods.length && !notes.length) return null
  const next = appendFoods(record, foods)
  return notes.length
    ? { ...next, nutritionComplete: false, unestimatedMeals: [...notes, ...next.unestimatedMeals] }
    : next
}
