import { useState } from 'react'
import type { DailyRecord, FoodItem } from '../types'
import { createFoodId } from '../utils'
import { appendFoods, appendMealNote, mealLabels, mealTypes, normalizeMeal, restoreDeletedFood } from '../food/foodUtils'
import type { DeletedFood, FoodTemplate, FoodValues } from '../food/foodUtils'
import { FoodEditor } from './FoodEditor'
import { FoodShortcuts } from './FoodShortcuts'
import { MealEntryForm } from './MealEntryForm'

type FoodLogProps = {
  userId?: string
  record: DailyRecord
  previousRecord?: DailyRecord
  templates: FoodTemplate[]
  onSaveTemplates: (templates: FoodTemplate[]) => boolean
  onChange: (record: DailyRecord) => void
}

export function FoodLog({ userId, record, previousRecord, templates, onSaveTemplates, onChange }: FoodLogProps) {
  const [editing, setEditing] = useState<string | null>(null)
  const [deleted, setDeleted] = useState<DeletedFood[]>([])
  const [notice, setNotice] = useState('')
  const lastDeleted = deleted.at(-1)

  const favorite = (food: FoodItem) => {
    const values: FoodValues = { name: food.name, calories: food.calories, protein: food.protein, meal: food.meal }
    if (templates.some((template) => template.foods.length === 1 && template.foods[0].name === food.name &&
      template.foods[0].calories === food.calories && template.foods[0].protein === food.protein)) {
      setNotice('相同食物已在常用收藏中。'); return
    }
    if (onSaveTemplates([...templates, { id: createFoodId(), name: food.name, foods: [values] }])) setNotice(`已收藏：${food.name}`)
  }
  const remove = (entry: DeletedFood) => {
    setDeleted((current) => [...current, entry])
    setEditing(null)
    onChange({ ...record, nutritionComplete: false,
      foods: entry.kind === 'food' ? record.foods.filter((food) => food.id !== entry.item.id) : record.foods,
      unestimatedMeals: entry.kind === 'unestimated' ? record.unestimatedMeals.filter((meal) => meal.id !== entry.item.id) : record.unestimatedMeals,
    })
  }

  return (
    <section className="panel food-panel" aria-labelledby="food-title">
      <div className="section-heading"><h2 id="food-title">饮食</h2></div>
      <MealEntryForm
        onAddFood={(food) => {
          onChange(appendFoods(record, [{ ...food, id: createFoodId() }]))
          setNotice(`已添加${mealLabels[normalizeMeal(food.meal)]} · ${food.name}`)
        }}
        onAddNote={(description, meal) => {
          onChange(appendMealNote(record, description, meal))
          setNotice(`已添加${mealLabels[meal]} · ${description}（营养待估算）`)
        }}
      />
      <p className="food-help" role="status">{notice}</p>
      <p className="food-help">{userId
        ? '当前账号的收藏与餐食模板只保存在这台设备的浏览器，不会跨设备同步。'
        : '收藏与餐食模板只保存在当前浏览器。'}</p>
      <FoodShortcuts userId={userId} record={record} previousRecord={previousRecord} templates={templates} onSaveTemplates={onSaveTemplates}
        onAdd={(foods) => onChange(appendFoods(record, foods))} />
      {lastDeleted && <div className="food-undo" role="status">
        <span>已删除：{lastDeleted.kind === 'food' ? lastDeleted.item.name : lastDeleted.item.description}</span>
        <button type="button" className="secondary-button" onClick={() => {
          onChange(restoreDeletedFood(record, lastDeleted)); setDeleted((current) => current.slice(0, -1))
        }}>撤销删除</button>
      </div>}
      {record.foods.length === 0 && record.unestimatedMeals.length === 0 && <p className="empty-state">这天还没有饮食记录</p>}
      {mealTypes.map((meal) => {
        const foods = record.foods.filter((food) => normalizeMeal(food.meal) === meal)
        return foods.length > 0 && <div className="meal-group" key={meal}>
          <h3>{mealLabels[meal]}</h3>
          <ul className="food-list">
            {foods.map((food) => <li key={food.id}>
              {editing === food.id ? <FoodEditor initial={food} submitLabel="保存修改" onCancel={() => setEditing(null)} onSave={(values) => {
                onChange({ ...record, foods: record.foods.map((item) => item.id === food.id ? { ...values, id: food.id } : item) })
                setEditing(null)
              }} /> : <>
                <div className="food-item-text"><strong>{food.name}</strong><span>{food.calories} kcal / {food.protein} g</span></div>
                <div className="food-actions">
                  <button type="button" onClick={() => setEditing(food.id)}>编辑</button>
                  <button type="button" onClick={() => favorite(food)}>收藏</button>
                  <button type="button" onClick={() => remove({ kind: 'food', date: record.date, item: food, index: record.foods.indexOf(food) })}>删除</button>
                </div>
              </>}
            </li>)}
          </ul>
        </div>
      })}
      {record.unestimatedMeals.length > 0 && <div className="unestimated-meals">
        <div className="unestimated-meals-heading"><h3>营养待估算</h3><span>{record.unestimatedMeals.length} 条</span></div>
        <p>这些饮食已记下。补齐营养值后会计入汇总。</p>
        <ul className="unestimated-meal-list">{record.unestimatedMeals.map((meal) => <li key={meal.id}>
          {editing === meal.id ? <FoodEditor initial={{ name: meal.description, calories: 0, protein: 0, meal: meal.meal }} emptyNutrition
            submitLabel="确认补齐" onCancel={() => setEditing(null)} onSave={(values) => {
              onChange({ ...record, foods: [{ ...values, id: createFoodId() }, ...record.foods],
                unestimatedMeals: record.unestimatedMeals.filter((item) => item.id !== meal.id) })
              setEditing(null)
            }} /> : <>
            <div><strong>{meal.description}</strong><span>{mealLabels[normalizeMeal(meal.meal)]}{meal.reason && ` · ${meal.reason}`}</span></div>
            <div className="food-actions">
              <button type="button" onClick={() => setEditing(meal.id)}>补齐营养值</button>
              <button type="button" onClick={() => remove({ kind: 'unestimated', date: record.date, item: meal, index: record.unestimatedMeals.indexOf(meal) })}>删除</button>
            </div>
          </>}
        </li>)}</ul>
      </div>}
      <div className="nutrition-completeness">
        <label><input type="checkbox" checked={record.nutritionComplete}
          onChange={(event) => onChange({ ...record, nutritionComplete: event.target.checked })} />
          <span>当天饮食已全部记完</span></label>
        <p className="food-help">{record.unestimatedMeals.length > 0
          ? `还有 ${record.unestimatedMeals.length} 条营养待估算，可以先确认当天饮食已记完。`
          : '添加或删除饮食后，可以重新确认当天记录。'}</p>
      </div>
    </section>
  )
}
