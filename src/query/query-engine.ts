import { QueryDTO } from '../types'
import { parseRange, parseTimeString } from '../util/time'
import { tagRepo } from '../repo/tag.repo'
import { todoGroupRepo } from '../repo/todo_group.repo'
import { EventQueryFilters } from '../repo/event.repo'
import { TodoQueryFilters } from '../repo/todo.repo'

/**
 * Unified Query Engine: parses a QueryDTO into standardized repo filters.
 * All list/stat commands route through here — repos never assemble ad-hoc SQL.
 *
 * Default time-window semantics (when no `range`/`since`/`until` given):
 *   - For a habitual tag this is constrained by the tag's `recurring.type`
 *     (daily → current business day, weekly → current week, monthly → current month,
 *      null → no window).
 *   - Todo queries are NOT auto-constrained (no recurring concept).
 */

export function resolveEventFilters(query: QueryDTO, tagId?: number): EventQueryFilters {
    const filters: EventQueryFilters = {}

    if (tagId !== undefined) {
        filters.tag_id = tagId
    }

    // time window
    if (query.range) {
        const r = parseRange(query.range)
        filters.since = r.since
        filters.until = r.until
    } else {
        // explicit since/until take precedence; otherwise auto-constrain by tag recurring type
        if (query.since || query.until) {
            if (query.since) filters.since = parseTimeString(query.since)
            if (query.until) filters.until = parseTimeString(query.until)
        } else if (tagId !== undefined) {
            const tag = tagRepo.findById(tagId)
            if (tag) {
                const type = JSON.parse(tag.options)?.recurring?.type ?? null
                const r = defaultWindowForType(type)
                filters.since = r.since
                filters.until = r.until
            }
        }
    }

    if (query.completed !== undefined) filters.completed = query.completed
    if (query.status) filters.status = query.status
    if (query.limit) filters.limit = query.limit

    // type filter: recurring / oneoff
    if (query.type === 'recurring') filters.recurring = true
    else if (query.type === 'oneoff') filters.recurring = false

    return filters
}

function defaultWindowForType(type: string | null): { since?: string; until?: string } {
    if (!type) return {} // one-off → no window
    return parseRange(
        type === 'daily' ? 'today' : type === 'weekly' ? 'this_week' : type === 'monthly' ? 'this_month' : 'all'
    )
}

export function resolveTodoFilters(query: QueryDTO): TodoQueryFilters {
    const filters: TodoQueryFilters = {}

    if (query.group) {
        const g = todoGroupRepo.findByName(query.group)
        if (g) filters.group_id = g.id
    }
    if (query.status) filters.status = query.status
    if (query.priority) filters.priority = query.priority
    if (query.limit) filters.limit = query.limit
    return filters
}

/** Resolves a tag name → id, returning undefined if not found / not provided. */
export function resolveTagId(query: QueryDTO): number | undefined {
    if (!query.tag) return undefined
    const tag = tagRepo.findByTag(query.tag)
    return tag ? tag.id : undefined
}
