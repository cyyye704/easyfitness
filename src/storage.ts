import type { DailyRecord } from './types'
import { createEmptyRecord, isDateKey, roundToOneDecimal } from './utils.ts'
import { normalizeMeal } from './food/foodUtils.ts'
import { parseCorosDailyData } from './data/validation.ts'

const STORAGE_KEY = 'easyfitness.records.v1'
const COROS_STORAGE_ERROR = '本地 COROS 记录格式无法识别，原数据已保留，未覆盖。请先修复或导出原记录。'
const COROS_PRESERVATION_ERROR = '本地记录已有 COROS 数据，当前修改未保留这些数据。请重新加载后重试。'

const parseStoredCoros = (value: unknown, date: string) => {
  try {
    return parseCorosDailyData(value, date)
  } catch {
    throw new Error(COROS_STORAGE_ERROR)
  }
}

type StoredRecords = {
  version: 1
  records: Record<string, DailyRecord>
}

export type LoadRecordsResult = {
  records: Record<string, DailyRecord>
  warning: string | null
}

export type SaveRecordsResult = {
  ok: boolean
  error: string | null
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  Boolean(value) && typeof value === 'object'

const normalizeNullableNumber = (
  value: unknown,
  minimum: number,
  maximum = Number.POSITIVE_INFINITY,
) => {
  if (value === null || value === '') {
    return null
  }

  const number = Number(value)
  return Number.isFinite(number) && number >= minimum && number <= maximum
    ? number
    : null
}

export const loadRecords = (): LoadRecordsResult => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)

    if (!raw) {
      return { records: {}, warning: null }
    }

    const parsed: unknown = JSON.parse(raw)

    if (
      !isObject(parsed) ||
      parsed.version !== 1 ||
      !isObject(parsed.records)
    ) {
      return {
        records: {},
        warning: '本地记录格式或版本无法识别，原数据未被自动覆盖。',
      }
    }

    const records: Record<string, DailyRecord> = {}
    let ignoredInvalidContent = false

    Object.entries(parsed.records).forEach(([date, value]) => {
      // Never let a malformed or newer COROS block be discarded during normalization.
      const coros = isObject(value) && value.coros !== undefined
        ? parseStoredCoros(value.coros, date) : undefined
      if (!isDateKey(date) || !isObject(value)) {
        ignoredInvalidContent = true
        return
      }

      const foods = Array.isArray(value.foods)
        ? value.foods.flatMap((food, index) => {
            if (!isObject(food)) {
              ignoredInvalidContent = true
              return []
            }

            const name = typeof food.name === 'string' ? food.name.trim() : ''
            const calories = normalizeNullableNumber(food.calories, 0)
            const protein = normalizeNullableNumber(food.protein, 0)

            if (!name || calories === null || protein === null) {
              ignoredInvalidContent = true
              return []
            }

            return [
              {
                id:
                  typeof food.id === 'string' && food.id
                    ? food.id
                    : `legacy-${date}-${index}`,
                name,
                calories: Math.round(calories),
                protein: roundToOneDecimal(protein),
                meal: normalizeMeal(food.meal),
              },
            ]
          })
        : []

      if (!Array.isArray(value.foods)) {
        ignoredInvalidContent = true
      }

      const unestimatedMeals = Array.isArray(value.unestimatedMeals)
        ? value.unestimatedMeals.flatMap((meal, index) => {
            if (!isObject(meal)) {
              ignoredInvalidContent = true
              return []
            }

            const description =
              typeof meal.description === 'string' ? meal.description.trim() : ''
            const reason = typeof meal.reason === 'string' ? meal.reason.trim() : ''

            if (!description) {
              ignoredInvalidContent = true
              return []
            }

            if (typeof meal.reason !== 'string') {
              ignoredInvalidContent = true
            }

            return [
              {
                id:
                  typeof meal.id === 'string' && meal.id
                    ? meal.id
                    : `legacy-meal-${date}-${index}`,
                description,
                reason,
                ...(meal.meal === undefined ? {} : { meal: normalizeMeal(meal.meal) }),
              },
            ]
          })
        : []

      if (
        value.unestimatedMeals !== undefined &&
        !Array.isArray(value.unestimatedMeals)
      ) {
        ignoredInvalidContent = true
      }

      const weightKg = normalizeNullableNumber(value.weightKg, 0)
      const sleepHours = normalizeNullableNumber(value.sleepHours, 0, 24)

      if (
        (value.weightKg !== null && weightKg === null) ||
        (value.sleepHours !== null && sleepHours === null)
      ) {
        ignoredInvalidContent = true
      }

      records[date] = {
        ...createEmptyRecord(date),
        weightKg,
        sleepHours,
        training: typeof value.training === 'string' ? value.training : '',
        trainingStatus: value.trainingStatus === 'trained' || value.trainingStatus === 'rest'
          ? value.trainingStatus : 'unrecorded',
        nutritionComplete: value.nutritionComplete === true &&
          Array.isArray(value.foods) && foods.length === value.foods.length &&
          (value.unestimatedMeals === undefined ||
            (Array.isArray(value.unestimatedMeals) && unestimatedMeals.length === value.unestimatedMeals.length)),
        foods,
        unestimatedMeals,
        ...(coros === undefined ? {} : { coros }),
      }

      if (typeof value.training !== 'string') {
        ignoredInvalidContent = true
      }
    })

    return {
      records,
      warning: ignoredInvalidContent
        ? '部分本地记录格式异常，已忽略异常内容并保留其他记录。'
        : null,
    }
  } catch (error) {
    return {
      records: {},
      warning: error instanceof Error && error.message === COROS_STORAGE_ERROR
        ? COROS_STORAGE_ERROR : '无法读取本地记录，原数据未被自动覆盖。',
    }
  }
}

export const saveRecords = (
  records: Record<string, DailyRecord>,
): SaveRecordsResult => {
  try {
    // Guard existing source data too: a failed load must not be followed by a
    // write that silently replaces unsupported COROS fields with an empty record.
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const previous: unknown = JSON.parse(raw)
      if (isObject(previous) && isObject(previous.records)) {
        for (const [date, record] of Object.entries(previous.records)) {
          if (isObject(record) && record.coros !== undefined) {
            parseStoredCoros(record.coros, date)
            if (records[date]?.coros === undefined) throw new Error(COROS_PRESERVATION_ERROR)
          }
        }
      }
    }
    for (const [date, record] of Object.entries(records)) {
      if (record.coros !== undefined) parseStoredCoros(record.coros, date)
    }
    const payload: StoredRecords = {
      version: 1,
      records,
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
    return { ok: true, error: null }
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error &&
        [COROS_STORAGE_ERROR, COROS_PRESERVATION_ERROR].includes(error.message)
        ? error.message : '本地保存失败，请检查浏览器存储权限或剩余空间。',
    }
  }
}
