import type { DailyRecord, NutritionSummary, RatingResult } from '../types'
import { getNutritionLogStatus, getRatingLabel, hasNutritionValues } from '../utils'
import { formatCorosSleep } from '../coros/import'

type DailySummaryProps = {
  record: DailyRecord
  summary: NutritionSummary
  rating: RatingResult
}

export function DailySummary({ record, summary, rating }: DailySummaryProps) {
  const showNutrition = hasNutritionValues(record)
  return (
    <section className="panel summary-panel" aria-labelledby="summary-title">
      <div className="section-heading">
        <h2 id="summary-title">{record.date}</h2>
      </div>

      <div className="summary-grid">
        <div>
          <span>已记录热量</span>
          <strong>{showNutrition ? summary.totalCalories : '—'}</strong>
          <small>kcal</small>
        </div>
        <div>
          <span>已记录蛋白质</span>
          <strong>{showNutrition ? summary.totalProtein : '—'}</strong>
          <small>g</small>
        </div>
        <div>
          <span>评价</span>
          <strong>{getRatingLabel(record, rating)}</strong>
          {rating.rating !== '待补充' && <small>{rating.score >= 0 ? '+' : ''}{rating.score}</small>}
        </div>
      </div>

      {record.coros && <div className="coros-summary" aria-label="COROS 设备记录">
        {record.coros.activeCaloriesKcal !== null && <p>COROS 活动热量 <strong>{record.coros.activeCaloriesKcal} kcal</strong>（不含静息代谢）</p>}
        {record.coros.sleepHours !== null && <p>COROS 睡眠 <strong>{formatCorosSleep(record.coros.sleepHours)}</strong>
          {record.sleepHours !== record.coros.sleepHours && (record.sleepHours === null ? ' · 尚未填写到当天睡眠' : ' · 当天睡眠保留原值')}</p>}
        <p>来源：COROS · 读取于 {new Date(record.coros.syncedAt).toLocaleString('zh-CN')}</p>
      </div>}

      <p className="summary-incomplete-note">{getNutritionLogStatus(record)}</p>

      <ul className="reason-list">
        {rating.reasons.map((reason) => (
          <li key={reason}>{reason}</li>
        ))}
      </ul>
      <p className="food-help">全天摄入可计算、训练状态已确认且已填写睡眠时，生成通用评分。</p>
    </section>
  )
}
