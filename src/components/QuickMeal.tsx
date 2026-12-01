import { useId, useMemo, useRef, useState } from 'react'
import type { DailyRecord, MealType } from '../types'
import { createFoodId } from '../utils'
import { appendFoods, appendMealNote, mealLabels, mealTypes, type FoodTemplate } from '../food/foodUtils'
import { appendMealCopy, findRecentMeal, mealForHour, type CopyItem, type CopyRow } from '../food/quickMeal'
import { MealEntryForm } from './MealEntryForm'
import '../styles/quick-meal.css'

type Props = {
  record: DailyRecord
  records: Record<string, DailyRecord>
  templates: FoodTemplate[]
  onChange: (record: DailyRecord) => void
}

function MealCopyReview({ items, meal, record, onConfirm }: {
  items: CopyItem[]
  meal: MealType
  record: DailyRecord
  onConfirm: (next: DailyRecord, count: number) => void
}) {
  const [rows, setRows] = useState<CopyRow[]>(() => items.map(item => ({ item, selected: true, servings: '1' })))
  const [error, setError] = useState('')
  const selectedCount = rows.filter(row => row.selected).length

  function editRow(index: number, patch: Partial<Pick<CopyRow, 'selected' | 'servings'>>) {
    setRows(current => current.map((row, i) => i === index ? { ...row, ...patch } : row))
    setError('')
  }

  return <form className="quick-meal-review" onSubmit={event => {
    event.preventDefault()
    const next = appendMealCopy(record, meal, rows)
    if (next) onConfirm(next, selectedCount)
    else setError('请检查份数和折算后的营养值。')
  }}>
    <ul>{rows.map(({ item, selected, servings }, index) => {
      const name = item.kind === 'food' ? item.food.name : item.note.description
      return <li key={index}>
        <label className="quick-meal-choice">
          <input type="checkbox" checked={selected} onChange={event => editRow(index, { selected: event.target.checked })} />
          <span>{name}<small>{item.kind === 'food'
            ? `每份 ${item.food.calories} kcal · 蛋白质 ${item.food.protein} g`
            : '营养未估算'}</small></span>
        </label>
        <label className="quick-meal-amount">
          <input aria-label={`${name}份数`} type="number" inputMode="decimal" step="any" min="0" max="100"
            required disabled={!selected} value={servings} onChange={event => editRow(index, { servings: event.target.value })} />
          <span>份</span>
        </label>
      </li>
    })}</ul>
    {error && <p className="ai-inline-error" role="alert">{error}</p>}
    <button className="primary-button" type="submit" disabled={!selectedCount}>
      确认添加 {selectedCount} 项到{mealLabels[meal]}
    </button>
  </form>
}

function MealSources({ record, records, templates, meal, onConfirm }: Omit<Props, 'onChange'> & {
  meal: MealType
  onConfirm: (record: DailyRecord, count: number) => void
}) {
  const recent = useMemo(() => findRecentMeal(records, record.date, meal), [records, record.date, meal])
  const matching: FoodTemplate[] = []
  const remaining: FoodTemplate[] = []
  for (const template of templates) {
    const group = template.foods.some(food => food.meal === meal) ? matching : remaining
    group.push(template)
  }
  const orderedTemplates = [...matching, ...remaining]
  const visibleTemplates = orderedTemplates.slice(0, 2)
  const otherTemplates = orderedTemplates.slice(2)
  const [choice, setChoice] = useState<string | null>(null)
  const defaultChoice = recent ? 'recent' : matching[0] ? `template:${matching[0].id}` : 'manual'
  const preferred = choice ?? defaultChoice
  const template = templates.find(template => preferred === `template:${template.id}`)
  const showRecent = Boolean(recent && preferred === 'recent')
  const source = showRecent || template ? preferred : 'manual'
  const items: CopyItem[] = showRecent && recent ? recent.items : (template?.foods ?? []).map(food => ({ kind: 'food', food }))
  const selectedOther = otherTemplates.some(template => source === `template:${template.id}`)

  return <>
    <div className="quick-meal-sources" role="group" aria-label="餐食来源">
      {recent && <button type="button" aria-pressed={showRecent} onClick={() => setChoice('recent')}>
        最近的{mealLabels[meal]} · {recent.date.slice(5)}
      </button>}
      {visibleTemplates.map(template => <button key={template.id} type="button" aria-pressed={source === `template:${template.id}`}
        onClick={() => setChoice(`template:${template.id}`)}>常用 · {template.name}</button>)}
      {otherTemplates.length > 0 && <select aria-label="更多常用餐食" value={selectedOther ? source : ''}
        onChange={event => setChoice(event.target.value)}>
        <option value="" disabled>更多常用（{otherTemplates.length}）</option>
        {otherTemplates.map(template => <option key={template.id} value={`template:${template.id}`}>{template.name}</option>)}
      </select>}
      <button type="button" aria-pressed={source === 'manual'} onClick={() => setChoice('manual')}>手动填写</button>
    </div>
    <div hidden={source !== 'manual'}>
      <MealEntryForm meal={meal}
        onAddFood={food => onConfirm(appendFoods(record, [{ ...food, id: createFoodId() }]), 1)}
        onAddNote={(description, targetMeal) => onConfirm(appendMealNote(record, description, targetMeal), 1)} />
    </div>
    {source !== 'manual' && <MealCopyReview key={showRecent ? `${recent?.date}:${meal}` : source}
      items={items} meal={meal} record={record} onConfirm={onConfirm} />}
  </>
}

export function QuickMeal({ record, records, templates, onChange }: Props) {
  const [open, setOpen] = useState(false)
  const [meal, setMeal] = useState<MealType>(() => mealForHour(new Date().getHours()))
  const [notice, setNotice] = useState('')
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelId = useId()

  function confirm(next: DailyRecord, count: number) {
    onChange(next)
    setNotice(`已向 ${record.date} 的${mealLabels[meal]}添加 ${count} 项。`)
    setOpen(false)
    triggerRef.current?.focus()
  }

  return <div className="quick-meal">
    <button type="button" className="quick-meal-trigger" ref={triggerRef} aria-expanded={open} aria-controls={panelId} onClick={() => {
      if (!open) {
        setMeal(mealForHour(new Date().getHours()))
        setNotice('')
      }
      setOpen(!open)
    }}><strong>记一餐</strong><span aria-hidden="true">{open ? '−' : '＋'}</span></button>
    <div id={panelId} hidden={!open}>
      {open && <div className="quick-meal-body">
        <label className="quick-meal-type"><span>餐次</span>
          <select value={meal} onChange={event => setMeal(event.target.value as MealType)}>
            {mealTypes.map(value => <option key={value} value={value}>{mealLabels[value]}</option>)}
          </select>
        </label>
        <MealSources record={record} records={records} templates={templates} meal={meal} onConfirm={confirm} />
      </div>}
    </div>
    <p className="food-help" role="status">{notice}</p>
  </div>
}
