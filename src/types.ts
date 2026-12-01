export type DayRating = '加分' | '持平' | '扣分' | '待补充'

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack' | 'unspecified'
export type TrainingStatus = 'unrecorded' | 'trained' | 'rest'

export type FoodItem = {
  id: string
  name: string
  calories: number
  protein: number
  meal?: MealType
}

export type UnestimatedMeal = {
  id: string
  description: string
  reason: string
  meal?: MealType
}

export type CorosDailyData = {
  sourceDate: string
  sleepHours: number | null
  activeCaloriesKcal: number | null
  syncedAt: string
}

export type DailyRecord = {
  date: string
  weightKg: number | null
  training: string
  trainingStatus: TrainingStatus
  /** The user confirmed that all food was logged, including unestimated meals. */
  nutritionComplete: boolean
  sleepHours: number | null
  foods: FoodItem[]
  unestimatedMeals: UnestimatedMeal[]
  coros?: CorosDailyData
}

export type NutritionSummary = {
  totalCalories: number
  totalProtein: number
}

export type RatingResult = {
  rating: DayRating
  score: number
  reasons: string[]
}

export type KnowledgeItem = {
  title: string
  description: string
  cards: KnowledgeCard[]
}

export type KnowledgeCard = {
  title: string
  summary: string
  details: string[]
  takeaway: string
}
