import { tagRepo } from '../repo/tag.repo'
import { eventRepo } from '../repo/event.repo'
import { QueryDTO, TagStats, TrackerTag } from '../types'
import { parseOptions, getRecurringType } from '../util/options'
import { parseTimeString } from '../util/time'
import { differenceInDays, differenceInCalendarWeeks, differenceInCalendarMonths } from 'date-fns'

/**
 * Streak stats: based on completed CYCLES (status='done' placeholders), NOT raw dates.
 * Fixes v1 bug where a weekly tag checked multiple times a week inflated the streak.
 */

interface StreakResult {
    current: number
    longest: number
}

function computeStreak(dates: Date[], diffFn: (a: Date, b: Date) => number): StreakResult {
    if (dates.length === 0) return { current: 0, longest: 0 }
    let longest = 1
    let run = 1
    for (let i = 1; i < dates.length; i++) {
        const diff = diffFn(dates[i], dates[i - 1])
        if (diff === 1) run++
        else if (diff > 1) run = 1
        if (run > longest) longest = run
    }
    // current streak: is the latest completion within the current period?
    const diffNow = diffFn(new Date(), dates[dates.length - 1])
    const current = diffNow <= 1 ? run : 0
    return { current, longest }
}

export class StatisticService {
    getStatistics(query?: QueryDTO): TagStats[] {
        const now = new Date()
        const since = query?.since ? parseTimeString(query.since) : undefined
        const until = query?.until ? parseTimeString(query.until) : undefined

        let tags: (TrackerTag | undefined)[]
        if (query?.tag) tags = [tagRepo.findByTag(query.tag)]
        else tags = tagRepo.findAllActive()
        const active = tags.filter((t): t is TrackerTag => t !== undefined)

        return active.map((tag) => this.statForTag(tag, now, since, until))
    }

    private statForTag(tag: TrackerTag, now: Date, since?: string, until?: string): TagStats {
        const opts = parseOptions(tag.options)
        const type = getRecurringType(opts)

        const cycles = eventRepo.findCompletedCycles(tag.id, since, until)
        const dates = cycles.map((c) => new Date(c.completed_at!)).sort((a, b) => a.getTime() - b.getTime())

        const daily = computeStreak(dates, (a, b) => differenceInDays(a, b))
        const weekly = computeStreak(dates, (a, b) => differenceInCalendarWeeks(a, b, { weekStartsOn: 1 }))
        const monthly = computeStreak(dates, (a, b) => differenceInCalendarMonths(a, b))

        return {
            tag_id: tag.id,
            tag: tag.tag,
            recurring_type: type,
            first_completed_at: dates.length ? dates[0].toISOString() : null,
            total_completed_cycles: dates.length,
            current_daily_streak: daily.current,
            longest_daily_streak: daily.longest,
            current_weekly_streak: weekly.current,
            longest_weekly_streak: weekly.longest,
            current_monthly_streak: monthly.current,
            longest_monthly_streak: monthly.longest,
        }
    }
}

export const statisticService = new StatisticService()
