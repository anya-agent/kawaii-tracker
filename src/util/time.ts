import {
    parse,
    subHours,
    startOfDay,
    addHours,
    format,
    subDays,
    startOfWeek,
    startOfMonth,
    subMinutes,
    subMonths,
} from 'date-fns'
import { REFRESH_TIME } from '../env'

/**
 * Parses REFRESH_TIME into total hours. e.g. "04:00" -> 4.
 */
export function getOffsetHours(): number {
    const [hours] = REFRESH_TIME.split(':').map(Number)
    return hours || 0
}

/**
 * Returns the "Business Day" boundary (midnight) for a given timestamp.
 * e.g. REFRESH_TIME=04:00 → 2024-05-01 03:00 maps to 2024-04-30 00:00:00.
 */
export function getBusinessDate(date: Date = new Date()): Date {
    const offset = getOffsetHours()
    const adjustedTime = subHours(date, offset)
    return startOfDay(adjustedTime)
}

/** Exact start datetime of the current business day. */
export function getBusinessDayStart(date: Date = new Date()): Date {
    return addHours(getBusinessDate(date), getOffsetHours())
}

/** Formats to ISO 8601 without milliseconds. */
export function formatIso(date: Date = new Date()): string {
    return format(date, "yyyy-MM-dd'T'HH:mm:ssXXX")
}

/** YYYY-MM-DD of the business date. */
export function formatBusinessDateStr(date: Date): string {
    return format(getBusinessDate(date), 'yyyy-MM-dd')
}

/** Start of current business week (Monday at REFRESH_TIME). */
export function getBusinessWeekStart(date: Date = new Date()): Date {
    const bizDate = getBusinessDate(date)
    const weekStart = startOfWeek(bizDate, { weekStartsOn: 1 })
    return addHours(weekStart, getOffsetHours())
}

/** Start of current business month (1st at REFRESH_TIME). */
export function getBusinessMonthStart(date: Date = new Date()): Date {
    const bizDate = getBusinessDate(date)
    return addHours(startOfMonth(bizDate), getOffsetHours())
}

/**
 * Parses a "since"/"until" string into ISO:
 * relative `3m`/`12h`/`30d`/`3M`, or absolute `YYYY-MM-DD`.
 */
export function parseTimeString(timeStr?: string): string | undefined {
    if (!timeStr) return undefined
    const match = timeStr.match(/^(\d+)([mhdM])$/)
    if (match) {
        const value = parseInt(match[1], 10)
        const unit = match[2]
        const now = new Date()
        switch (unit) {
            case 'm':
                return formatIso(subMinutes(now, value))
            case 'h':
                return formatIso(subHours(now, value))
            case 'd':
                return formatIso(subDays(now, value))
            case 'M':
                return formatIso(subMonths(now, value))
        }
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(timeStr)) {
        return formatIso(getBusinessDayStart(new Date(timeStr)))
    }
    return undefined
}

/** Parses a `range` token into { since, until } ISO window (business-day aware). */
export function parseRange(range?: string): { since?: string; until?: string } {
    if (!range || range === 'all') return {}
    const now = new Date()
    const startToday = getBusinessDayStart(now)

    if (range === 'today' || range === 'session' || range === 'cycle') {
        return { since: formatIso(startToday) }
    }
    if (range === 'yesterday') {
        const startYest = addHours(subDays(getBusinessDate(now), 1), getOffsetHours())
        return { since: formatIso(startYest), until: formatIso(startToday) }
    }
    if (range === 'this_week') {
        return { since: formatIso(getBusinessWeekStart(now)) }
    }
    if (range === 'this_month') {
        return { since: formatIso(getBusinessMonthStart(now)) }
    }
    return {}
}

/**
 * ISO day-of-week for a date: 1=Monday ... 7=Sunday (ISO-8601).
 */
export function getIsoWeekday(date: Date = new Date()): number {
    const d = date.getDay()
    return d === 0 ? 7 : d
}
