import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mealForHour, findRecentMeal, appendMealCopy, type CopyRow } from '../src/food/quickMeal.ts'
import { createEmptyRecord } from '../src/utils.ts'

const lunchFood = { id: 'old-food', name: '米饭', calories: 150, protein: 3, meal: 'lunch' as const }
const lunchNote = { id: 'old-note', description: '食堂小炒', reason: '份量未知', meal: 'lunch' as const }

test('local clock suggests meals and snacks', () => {
  assert.deepEqual([0, 6, 12, 16, 19, 23].map(mealForHour), ['snack', 'breakfast', 'lunch', 'snack', 'dinner', 'snack'])
})

test('most recent earlier occurrence can span gaps, include notes and exclude future or other meals', () => {
  const withLunch = (date: string) => ({ ...createEmptyRecord(date), foods: [lunchFood], unestimatedMeals: [lunchNote] })
  const otherMeals = { ...createEmptyRecord('2026-12-06'),
    foods: [{ ...lunchFood, meal: 'dinner' as const }], unestimatedMeals: [{ id: 'legacy', description: '聚餐', reason: '' }] }
  const records = Object.fromEntries([withLunch('2026-12-09'), otherMeals, withLunch('2026-12-05'),
    withLunch('2026-12-02'), withLunch('2026-12-07')].map(record => [record.date, record]))
  const latest = findRecentMeal(records, '2026-12-07', 'lunch')
  assert.equal(latest?.date, '2026-12-05')
  assert.deepEqual(latest?.items.map(item => item.kind), ['food', 'note'])
  assert.equal(findRecentMeal(records, '2026-12-02', 'lunch'), null)
  assert.equal(findRecentMeal(records, '2026-12-07', 'breakfast'), null)
  assert.equal(findRecentMeal(records, '2026-12-07', 'unspecified')?.date, '2026-12-06')
})

test('confirming a mixed preview appends only selected rows with independent quantities and IDs', () => {
  const existing = { ...createEmptyRecord('2026-12-07'), foods: [lunchFood], unestimatedMeals: [lunchNote],
    nutritionComplete: true, sleepHours: 7.5 }
  const rows: CopyRow[] = [
    { item: { kind: 'food', food: lunchFood }, selected: true, servings: '0.5' },
    { item: { kind: 'note', note: lunchNote }, selected: true, servings: '2' },
    { item: { kind: 'food', food: lunchFood }, selected: false, servings: '' },
  ]
  const next = appendMealCopy(existing, 'dinner', rows)
  assert.ok(next)
  assert.equal(next.foods.length, 2)
  assert.equal(next.unestimatedMeals.length, 2)
  assert.notEqual(next.foods[0].id, lunchFood.id)
  assert.notEqual(next.unestimatedMeals[0].id, lunchNote.id)
  assert.equal(next.foods[0].calories, 75)
  assert.equal(next.foods[0].protein, 1.5)
  assert.equal(next.foods[0].meal, 'dinner')
  assert.equal(next.unestimatedMeals[0].description, '食堂小炒 × 2 份')
  assert.equal(next.unestimatedMeals[0].reason, '份量未知')
  assert.equal(next.unestimatedMeals[0].meal, 'dinner')
  assert.equal(next.sleepHours, 7.5)
  assert.equal(next.nutritionComplete, false)
  assert.equal(existing.foods.length, 1)
  assert.equal(existing.unestimatedMeals.length, 1)
  assert.equal(existing.nutritionComplete, true)
})

test('an invalid selected portion, exceeding nutrition bounds or an empty selection prevents the entire append', () => {
  const record = createEmptyRecord('2026-12-07')
  const row: CopyRow = { item: { kind: 'note', note: lunchNote }, selected: true, servings: '1' }
  for (const servings of ['', '0', '-1', '101', 'Infinity', 'NaN']) {
    assert.equal(appendMealCopy(record, 'dinner', [row, { ...row, servings }]), null)
  }
  const large: CopyRow = { item: { kind: 'food', food: { ...lunchFood, calories: 100000 } }, selected: true, servings: '2' }
  assert.equal(appendMealCopy(record, 'dinner', [row, large]), null)
  assert.equal(appendMealCopy(record, 'dinner', [{ ...row, selected: false }]), null)
  assert.equal(record.unestimatedMeals.length, 0)
})
