import { tagRepo } from '../repo/tag.repo'
import { eventRepo, EventCreateInput } from '../repo/event.repo'
import { CreateEventDTO, UpdateEventDTO, QueryDTO, TrackerEvent } from '../types'
import { parseOptions, getRecurringType, getTarget, isWeekdayActive } from '../util/options'
import {
    formatIso,
    getBusinessDayStart,
    getBusinessWeekStart,
    getBusinessMonthStart,
    getIsoWeekday,
} from '../util/time'
import { resolveEventFilters, resolveTagId } from '../query/query-engine'

/**
 * Returns the ISO start of the current cycle for a recurring type.
 */
function currentCycleStart(type: string): string {
    switch (type) {
        case 'daily':
            return formatIso(getBusinessDayStart())
        case 'weekly':
            return formatIso(getBusinessWeekStart())
        case 'monthly':
            return formatIso(getBusinessMonthStart())
        default:
            return formatIso(getBusinessDayStart())
    }
}

export class EventService {
    addEvent(dto: CreateEventDTO): TrackerEvent {
        const tag = tagRepo.findByTag(dto.tag)
        if (!tag) throw new Error(`Tag '${dto.tag}' not found.`)

        const opts = parseOptions(tag.options)
        const type = getRecurringType(opts)
        const target = Math.max(1, getTarget(opts))
        const now = formatIso()

        // Non-recurring: simple standalone completed event
        if (!type) {
            return eventRepo.create({
                tag_id: tag.id,
                parent_id: null,
                completed_at: now,
                recurring_mark: 0,
                status: 'done',
                details: dto.details,
                mood: dto.mood,
            })
        }

        // Recurring: operate on the current cycle's placeholder
        let main = eventRepo.findActivePlaceholder(tag.id)

        if (!main) {
            // No active placeholder — check whether current cycle already completed
            const cycleStart = currentCycleStart(type)
            const latest = eventRepo.findLatestPlaceholderSince(tag.id, cycleStart)
            if (latest && latest.status === 'done') {
                // Cycle already satisfied → append a standalone event (won't affect streak)
                return eventRepo.create({
                    tag_id: tag.id,
                    parent_id: null,
                    completed_at: now,
                    recurring_mark: 0,
                    status: 'done',
                    details: dto.details,
                    mood: dto.mood,
                })
            }
            // Otherwise start a fresh placeholder for this cycle
            main = eventRepo.create({
                tag_id: tag.id,
                parent_id: null,
                completed_at: null,
                recurring_mark: 1,
                status: 'active',
            })
        }

        if (target === 1) {
            // Single target → complete the placeholder directly
            eventRepo.update(main.id, {
                completed_at: now,
                status: 'done',
                details: dto.details,
                mood: dto.mood,
            })
            return eventRepo.findById(main.id)!
        }

        // Multi-target → attach sub-event, complete placeholder when count reached
        const sub = eventRepo.create({
            tag_id: tag.id,
            parent_id: main.id,
            completed_at: now,
            recurring_mark: 0,
            status: 'done',
            details: dto.details,
            mood: dto.mood,
        })
        const count = eventRepo.countSubEvents(main.id)
        if (count >= target) {
            eventRepo.update(main.id, { completed_at: now, status: 'done' })
        }
        return sub
    }

    listEvents(query: QueryDTO) {
        const tagId = resolveTagId(query)
        const filters = resolveEventFilters(query, tagId)
        return eventRepo.find(filters)
    }

    updateEvent(eventId: number, dto: UpdateEventDTO): void {
        if (!eventRepo.findById(eventId)) throw new Error(`Event ${eventId} not found.`)
        eventRepo.update(eventId, dto)
    }

    deleteEvents(ids: number[]): void {
        eventRepo.softDeleteByIds(ids)
    }

    /**
     * Cron job: close out overdue cycles, then spawn placeholders for the new cycle.
     */
    cronDaily(): void {
        const tags = tagRepo.findAllActive()
        for (const tag of tags) {
            const opts = parseOptions(tag.options)
            const type = getRecurringType(opts)
            if (!type) continue

            const cycleStart = currentCycleStart(type)

            // 1) Close out stale active placeholders from previous cycles
            this.closeOverdueCycles(tag.id, cycleStart)

            // 2) Spawn placeholder if today/week is active & none exists yet
            if (type === 'daily') {
                const wd = getIsoWeekday()
                if (!isWeekdayActive(opts, wd)) continue
            }

            const existing = eventRepo.findLatestPlaceholderSince(tag.id, cycleStart)
            if (existing) continue // already have a placeholder for this cycle

            eventRepo.create({
                tag_id: tag.id,
                parent_id: null,
                completed_at: null,
                recurring_mark: 1,
                status: 'active',
            })
        }
    }

    /** Marks any still-active placeholders that predate `cycleStart` as overdue. */
    private closeOverdueCycles(tagId: number, cycleStart: string): void {
        const stale = eventRepo.find({
            tag_id: tagId,
            status: 'active',
            recurring: true,
        })
        for (const e of stale) {
            if (e.created_at < cycleStart) {
                eventRepo.update(e.id, { status: 'overdue' })
            }
        }
    }
}

export const eventService = new EventService()
