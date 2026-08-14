import { Option } from '../types'

const DEFAULT_OPTIONS: Option = {
    recurring: { type: null },
    repeat: { target: 1 },
}

/** Parses a raw options JSON string into an Option, safely falling back. */
export function parseOptions(raw: string | null | undefined): Option {
    if (!raw) return structuredClone(DEFAULT_OPTIONS)
    try {
        const parsed = JSON.parse(raw)
        return {
            recurring: {
                type: parsed?.recurring?.type ?? null,
                weekdays: parsed?.recurring?.weekdays ?? undefined,
            },
            repeat: {
                target: parsed?.repeat?.target ?? 1,
            },
        }
    } catch {
        return structuredClone(DEFAULT_OPTIONS)
    }
}

/** Serializes an Option to its canonical JSON string. */
export function stringifyOptions(option: Option): string {
    return JSON.stringify({
        recurring: {
            type: option.recurring?.type ?? null,
            weekdays: option.recurring?.weekdays ?? undefined,
        },
        repeat: {
            target: option.repeat?.target ?? 1,
        },
    })
}

export function getRecurringType(option: Option) {
    return option.recurring?.type ?? null
}

export function getTarget(option: Option): number {
    return option.repeat?.target ?? 1
}

export function getWeekdays(option: Option): number[] | undefined {
    return option.recurring?.weekdays
}

/** Whether a given ISO weekday (1=Mon..7=Sun) is active for this tag. */
export function isWeekdayActive(option: Option, isoWeekday: number): boolean {
    const weekdays = getWeekdays(option)
    if (!weekdays || weekdays.length === 0) return true // no restriction → every day
    return weekdays.includes(isoWeekday)
}
