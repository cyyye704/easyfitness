import type { ReactNode } from 'react'
import type { DailyRecord, NutritionSummary, RatingResult } from '../types'
import { getRatingLabel, hasNutritionValues } from '../utils'
import type { WorkspacePage } from '../workspace/navigation'
import { WorkspaceIcon } from './WorkspaceNavigation'

type Props = {
  record: DailyRecord
  summary: NutritionSummary
  rating: RatingResult
  hasProfile: boolean
  quickMeal: ReactNode
  onConfirmFoodLog: (complete: boolean) => void
  onNavigate: (page: WorkspacePage) => void
}

export function WorkspaceOverview({ record, summary, rating, hasProfile, quickMeal, onConfirmFoodLog, onNavigate }: Props) {
  const showNutrition = hasNutritionValues(record)
  return <div className="overview-content">
    {quickMeal}
    <section className="panel overview-summary" aria-labelledby="overview-title">
      <div className="overview-heading"><h2 id="overview-title">当日概览</h2><span className="overview-rating">{getRatingLabel(record, rating)}</span></div>
      <div className="overview-metrics">
        <div><span>已记录热量</span><strong>{showNutrition ? summary.totalCalories : '—'}<small>千卡</small></strong></div>
        <div><span>已记录蛋白质</span><strong>{showNutrition ? summary.totalProtein : '—'}<small>克</small></strong></div>
        <div><span>体重</span><strong>{record.weightKg ?? '—'}<small>公斤</small></strong></div>
        <div><span>睡眠</span><strong>{record.sleepHours ?? '—'}<small>小时</small></strong></div>
      </div>
      <div className="overview-checks">
        {record.nutritionComplete || record.foods.length > 0 || record.unestimatedMeals.length > 0 ? (
          <label className="overview-food-check">
            <input type="checkbox" checked={record.nutritionComplete}
              onChange={event => onConfirmFoodLog(event.target.checked)} />
            当天饮食已全部记完
          </label>
        ) : <span>尚未记录饮食</span>}
        {record.unestimatedMeals.length > 0 && <span>{record.unestimatedMeals.length} 条未估算</span>}
        <span>{record.trainingStatus === 'trained' ? '已训练' : record.trainingStatus === 'rest' ? '休息日' : '训练待确认'}</span>
        <button type="button" className="course-text-button" onClick={() => onNavigate('records')}>查看与编辑当日记录 →</button>
      </div>
      {record.unestimatedMeals.length > 0 && <p className="overview-note">热量与蛋白质仅汇总有营养值的食物。</p>}
    </section>
    <button type="button" className="overview-shortcut" onClick={() => onNavigate('ai')}>
      <WorkspaceIcon page="ai" /><span><strong>说一段话，整理记录</strong><small>AI 生成草稿，由你确认</small></span><b aria-hidden="true">→</b>
    </button>
    <div className="overview-footer">
      <button type="button" className="course-text-button" onClick={() => onNavigate('history')}>查看历史与统计 →</button>
      {!hasProfile && <button type="button" className="course-text-button" onClick={() => onNavigate('profile')}>完善个人档案 →</button>}
    </div>
  </div>
}
