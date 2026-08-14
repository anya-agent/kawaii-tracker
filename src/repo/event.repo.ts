import { db } from '../util/db'
import { TrackerEvent, UpdateEventDTO } from '../types'
import { formatIso } from '../util/time'

export interface EventCreateInput {
    tag_id: number
    parent_id: number | null
    recurring_mark: number
    status: string
    completed_at: string | null
    details?: string | null
    mood?: string | null
}

export interface EventQueryFilters {
    tag_id?: number
    since?: string
    until?: string
    completed?: boolean
    status?: string
    recurring?: boolean // true → only recurring-marked (cycle placeholders)
    parent_only?: boolean // true → exclude sub-events (parent_id IS NULL)
    limit?: number
}

export class EventRepo {
    create(data: EventCreateInput): TrackerEvent {
        const now = formatIso()
        const info = db
            .prepare(
                `INSERT INTO tracker_events
                 (tag_id, parent_id, details, mood, completed_at, recurring_mark, status, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .run(
                data.tag_id,
                data.parent_id,
                data.details ?? null,
                data.mood ?? null,
                data.completed_at,
                data.recurring_mark,
                data.status,
                now,
                now
            )
        return this.findById(info.lastInsertRowid as number)!
    }

    findById(id: number): TrackerEvent | undefined {
        return db
            .prepare('SELECT * FROM tracker_events WHERE id = ? AND deleted_at IS NULL')
            .get(id) as TrackerEvent | undefined
    }

    /** Active (not yet completed) cycle placeholder for a tag. */
    findActivePlaceholder(tagId: number): TrackerEvent | undefined {
        return db
            .prepare(
                `SELECT * FROM tracker_events
                 WHERE tag_id = ? AND recurring_mark = 1 AND status = 'active' AND deleted_at IS NULL
                 ORDER BY created_at DESC LIMIT 1`
            )
            .get(tagId) as TrackerEvent | undefined
    }

    /** Latest cycle placeholder for a tag since a given ISO start (completed or not). */
    findLatestPlaceholderSince(tagId: number, since: string): TrackerEvent | undefined {
        return db
            .prepare(
                `SELECT * FROM tracker_events
                 WHERE tag_id = ? AND recurring_mark = 1 AND deleted_at IS NULL AND created_at >= ?
                 ORDER BY created_at DESC LIMIT 1`
            )
            .get(tagId, since) as TrackerEvent | undefined
    }

    countSubEvents(parentId: number): number {
        const r = db
            .prepare('SELECT COUNT(*) AS c FROM tracker_events WHERE parent_id = ? AND deleted_at IS NULL')
            .get(parentId) as { c: number }
        return r.c
    }

    find(filters: EventQueryFilters = {}): (TrackerEvent & { tag_name: string })[] {
        let sql =
            'SELECT e.*, t.tag AS tag_name FROM tracker_events e JOIN tracker_tags t ON e.tag_id = t.id WHERE e.deleted_at IS NULL AND t.deleted_at IS NULL'
        const values: any[] = []

        if (filters.tag_id !== undefined) {
            sql += ' AND e.tag_id = ?'
            values.push(filters.tag_id)
        }
        if (filters.since) {
            sql += ' AND e.created_at >= ?'
            values.push(filters.since)
        }
        if (filters.until) {
            sql += ' AND e.created_at <= ?'
            values.push(filters.until)
        }
        if (filters.completed !== undefined) {
            sql += filters.completed ? ' AND e.completed_at IS NOT NULL' : ' AND e.completed_at IS NULL'
        }
        if (filters.status) {
            sql += ' AND e.status = ?'
            values.push(filters.status)
        }
        if (filters.recurring) {
            sql += ' AND e.recurring_mark = 1'
        }
        if (filters.parent_only) {
            sql += ' AND e.parent_id IS NULL'
        }
        sql += ' ORDER BY e.created_at DESC'
        if (filters.limit) {
            sql += ' LIMIT ?'
            values.push(filters.limit)
        }
        return db.prepare(sql).all(...values) as (TrackerEvent & { tag_name: string })[]
    }

    update(id: number, dto: UpdateEventDTO & { completed_at?: string; status?: string }): void {
        const fields: string[] = []
        const values: any[] = []
        if (dto.details !== undefined) {
            fields.push('details = ?')
            values.push(dto.details)
        }
        if (dto.mood !== undefined) {
            fields.push('mood = ?')
            values.push(dto.mood)
        }
        if (dto.completed_at !== undefined) {
            fields.push('completed_at = ?')
            values.push(dto.completed_at)
        }
        if (dto.status !== undefined) {
            fields.push('status = ?')
            values.push(dto.status)
        }
        if (fields.length === 0) return
        fields.push('updated_at = ?')
        values.push(formatIso())
        values.push(id)
        db.prepare(`UPDATE tracker_events SET ${fields.join(', ')} WHERE id = ? AND deleted_at IS NULL`).run(...values)
    }

    softDeleteByIds(ids: number[]): void {
        if (ids.length === 0) return
        const now = formatIso()
        const placeholders = ids.map(() => '?').join(',')
        db.prepare(
            `UPDATE tracker_events SET deleted_at = ?, updated_at = ? WHERE id IN (${placeholders}) AND deleted_at IS NULL`
        ).run(now, now, ...ids)
    }

    /** All completed cycle placeholders (parent_id IS NULL, recurring_mark=1) ordered by completed_at. */
    findCompletedCycles(tagId: number, since?: string, until?: string) {
        let sql =
            "SELECT * FROM tracker_events WHERE tag_id = ? AND recurring_mark = 1 AND parent_id IS NULL AND status = 'done' AND deleted_at IS NULL"
        const values: any[] = [tagId]
        if (since) {
            sql += ' AND completed_at >= ?'
            values.push(since)
        }
        if (until) {
            sql += ' AND completed_at <= ?'
            values.push(until)
        }
        sql += ' ORDER BY completed_at ASC'
        return db.prepare(sql).all(...values) as TrackerEvent[]
    }
}

export const eventRepo = new EventRepo()
