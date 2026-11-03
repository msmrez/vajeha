import type { TapEvent } from './types'

/** The periods a parent can look back over. */
export type UsageRange = 'week' | 'month' | 'all'

export const USAGE_RANGES: readonly UsageRange[] = ['week', 'month', 'all'] as const

/** Parts of the day, in local time: morning 5–12, afternoon 12–17, evening 17–21, night 21–5. */
export type DayPart = 'morning' | 'afternoon' | 'evening' | 'night'

export const DAY_PARTS: readonly DayPart[] = ['morning', 'afternoon', 'evening', 'night'] as const

export interface UsageBucket {
  /** Local start of the day (week/month) or of the month (all). */
  readonly start: number
  readonly count: number
}

export interface UsageSummary {
  readonly total: number
  /** Distinct local days with at least one tap. */
  readonly activeDays: number
  readonly perCard: ReadonlyMap<string, number>
  /** One per day for week/month, one per month for all; oldest first, empty days included. */
  readonly buckets: readonly UsageBucket[]
  readonly bucketUnit: 'day' | 'month'
  readonly dayParts: Readonly<Record<DayPart, number>>
}

const DAYS: Readonly<Record<Exclude<UsageRange, 'all'>, number>> = { week: 7, month: 30 }

export function startOfDay(t: number): number {
  const d = new Date(t)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

function startOfMonth(t: number): number {
  const d = new Date(t)
  d.setHours(0, 0, 0, 0)
  d.setDate(1)
  return d.getTime()
}

function addDays(dayStart: number, n: number): number {
  const d = new Date(dayStart)
  d.setDate(d.getDate() + n)
  return d.getTime()
}

function addMonths(monthStart: number, n: number): number {
  const d = new Date(monthStart)
  d.setMonth(d.getMonth() + n)
  return d.getTime()
}

export function dayPartOf(t: number): DayPart {
  const h = new Date(t).getHours()
  if (h >= 5 && h < 12) return 'morning'
  if (h >= 12 && h < 17) return 'afternoon'
  if (h >= 17 && h < 21) return 'evening'
  return 'night'
}

/** The first moment counted by a range: local midnight N-1 days ago, so "7 days" includes today. */
export function rangeStart(range: UsageRange, now: number): number | undefined {
  return range === 'all' ? undefined : addDays(startOfDay(now), -(DAYS[range] - 1))
}

/** Pure: groups the child's taps for the parent's usage screen. Uses the device's local calendar. */
export function summarizeUsage(taps: readonly TapEvent[], range: UsageRange, now: number): UsageSummary {
  const from = rangeStart(range, now) ?? Number.NEGATIVE_INFINITY
  const inRange = taps.filter((t) => t.at >= from && t.at <= now)

  const perCard = new Map<string, number>()
  const days = new Set<number>()
  const dayParts: Record<DayPart, number> = { morning: 0, afternoon: 0, evening: 0, night: 0 }
  for (const tap of inRange) {
    perCard.set(tap.cardId, (perCard.get(tap.cardId) ?? 0) + 1)
    days.add(startOfDay(tap.at))
    dayParts[dayPartOf(tap.at)]++
  }

  const bucketUnit = range === 'all' ? 'month' : 'day'
  const starts: number[] = []
  if (range === 'all') {
    const last = startOfMonth(now)
    const first = inRange.length ? startOfMonth(inRange.reduce((min, t) => Math.min(min, t.at), Infinity)) : last
    for (let m = first; m <= last; m = addMonths(m, 1)) starts.push(m)
  } else {
    for (let i = 0; i < DAYS[range]; i++) starts.push(addDays(from, i))
  }
  const counts = new Map<number, number>(starts.map((s) => [s, 0]))
  for (const tap of inRange) {
    const key = range === 'all' ? startOfMonth(tap.at) : startOfDay(tap.at)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }

  return {
    total: inRange.length,
    activeDays: days.size,
    perCard,
    buckets: starts.map((start) => ({ start, count: counts.get(start) ?? 0 })),
    bucketUnit,
    dayParts,
  }
}
