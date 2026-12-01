import type { AiDailyDraft, AiFoodDraft, AiMergeOptions } from './types.ts'
import type { DailyRecord, FoodItem, UnestimatedMeal } from '../types.ts'
import {
  createFoodId,
  createUnestimatedMealId,
  roundToOneDecimal,
} from '../utils.ts'

const normalizeDraftNumber = (
  value: number | null,
  maximum = Number.POSITIVE_INFINITY,
) =>
  typeof value === 'number' &&
  Number.isFinite(value) &&
  value >= 0 &&
  value <= maximum
    ? value
    : null

export const mergeFoodNameAndAmount = (name: string, amountText: string) => {
  const normalizedName = name.trim()
  const normalizedAmount = amountText.trim()

  if (!normalizedName || !normalizedAmount) {
    return normalizedName
  }

  const suffix = `（${normalizedAmount}）`
  return normalizedName.endsWith(suffix) ? normalizedName : `${normalizedName}${suffix}`
}

const appendDraftFood = (food: AiFoodDraft, foods: FoodItem[], notes: UnestimatedMeal[]) => {
  const name = mergeFoodNameAndAmount(food.name, food.amountText)
  if (!name) return
  const calories = normalizeDraftNumber(food.calories)
  const protein = normalizeDraftNumber(food.protein)

  if (calories === null || protein === null) {
    const values = [
      calories === null ? '热量待估算' : `草稿热量 ${Math.round(calories)} kcal`,
      protein === null ? '蛋白质待估算' : `草稿蛋白质 ${roundToOneDecimal(protein)} g`,
    ]
    notes.push({ id: createUnestimatedMealId(), description: name, reason: values.join('，') })
    return
  }
  foods.push({ id: createFoodId(), name, calories: Math.round(calories), protein: roundToOneDecimal(protein) })
}

const toUnestimatedMeal = (
  meal: AiDailyDraft['unestimatedMeals'][number],
): UnestimatedMeal | null => {
  const description = meal.description.trim()
  if (!description) {
    return null
  }

  return {
    id: createUnestimatedMealId(),
    description,
    reason: meal.reason.trim(),
  }
}

export const mergeTrainingText = (currentTraining: string, draftTraining: string) => {
  const current = currentTraining.trim()
  const draft = draftTraining.trim()

  if (!draft || draft === current) {
    return current
  }
  if (!current) {
    return draft
  }
  return `${current}\n${draft}`
}

export const hasSaveableAiDraft = (draft: AiDailyDraft) =>
  draft.foods.some((food) => food.name.trim().length > 0) ||
  draft.unestimatedMeals.some((meal) => meal.description.trim().length > 0) ||
  draft.training.trim().length > 0 ||
  normalizeDraftNumber(draft.weightKg) !== null ||
  normalizeDraftNumber(draft.sleepHours, 24) !== null

export const canConfirmAiDraft = (
  draft: AiDailyDraft | null,
  activeDate: string,
  confirming: boolean,
) =>
  Boolean(
    draft &&
      !confirming &&
      draft.date === activeDate &&
      hasSaveableAiDraft(draft),
  )

export const mergeAiDraft = (
  currentRecord: DailyRecord,
  draft: AiDailyDraft,
  options: AiMergeOptions,
): DailyRecord => {
  const newFoods: FoodItem[] = []
  const newUnestimatedMeals: UnestimatedMeal[] = []
  for (const food of draft.foods) appendDraftFood(food, newFoods, newUnestimatedMeals)
  for (const meal of draft.unestimatedMeals) {
    const normalized = toUnestimatedMeal(meal)
    if (normalized) newUnestimatedMeals.push(normalized)
  }

  const draftWeight = normalizeDraftNumber(draft.weightKg)
  const draftSleep = normalizeDraftNumber(draft.sleepHours, 24)

  const weightKg =
    draftWeight !== null &&
    (currentRecord.weightKg === null || options.replaceWeight)
      ? draftWeight
      : currentRecord.weightKg

  const sleepHours =
    draftSleep !== null &&
    (currentRecord.sleepHours === null || options.replaceSleep)
      ? draftSleep
      : currentRecord.sleepHours

  return {
    ...currentRecord,
    date: currentRecord.date,
    weightKg,
    sleepHours,
    nutritionComplete: newFoods.length > 0 || newUnestimatedMeals.length > 0
      ? false : currentRecord.nutritionComplete,
    trainingStatus: draft.training.trim() && draft.training.trim() !== currentRecord.training.trim()
      ? 'unrecorded' : currentRecord.trainingStatus,
    training: mergeTrainingText(currentRecord.training, draft.training),
    foods: [...newFoods, ...currentRecord.foods],
    unestimatedMeals: [
      ...newUnestimatedMeals,
      ...currentRecord.unestimatedMeals,
    ],
  }
}
