import { describe, it, expect, beforeEach } from 'vitest'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'

// Use an isolated temp DB per test run
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kt-test-'))
process.env.DB_PATH = path.join(tmpDir, 'tracker.db')
process.env.REFRESH_TIME = '04:00'

// Import AFTER env is set
import { tagService } from '../src/service/tag.service'
import { eventService } from '../src/service/event.service'
import { statisticService } from '../src/service/statistic.service'
import { todoService } from '../src/service/todo.service'
import { eventRepo } from '../src/repo/event.repo'
import { db } from '../src/util/db'

function resetDb() {
    db.prepare('DELETE FROM tracker_events').run()
    db.prepare('DELETE FROM tracker_tags').run()
    db.prepare('DELETE FROM todo_items').run()
    db.prepare('DELETE FROM todo_groups').run()
}

describe('kawaii-tracker', () => {
    beforeEach(() => {
        resetDb()
    })

    it('creates a daily recurring tag with weekdays', () => {
        const tag = tagService.createTag({
            tag: 'medication',
            option: { recurring: { type: 'daily', weekdays: [1, 3, 5] }, repeat: { target: 1 } },
        })
        expect(tag.id).toBeTruthy()
        const stored = tagService.listTags().find((t) => t.tag === 'medication')!
        const opts = JSON.parse(stored.options)
        expect(opts.recurring.type).toBe('daily')
        expect(opts.recurring.weekdays).toEqual([1, 3, 5])
    })

    it('completes a single-target habit with one check-in', () => {
        tagService.createTag({ tag: 'water', option: { recurring: { type: 'daily' }, repeat: { target: 1 } } })
        eventService.cronDaily() // spawn placeholder
        const ev = eventService.addEvent({ tag: 'water', mood: '💧' })
        expect(ev.status).toBe('done')
        const cycles = eventRepo.findCompletedCycles(
            tagService.listTags().find((t) => t.tag === 'water')!.id
        )
        expect(cycles.length).toBe(1)
    })

    it('requires 7 check-ins to complete a weekly x7 habit', () => {
        tagService.createTag({
            tag: 'vocab',
            option: { recurring: { type: 'weekly' }, repeat: { target: 7 } },
        })
        eventService.cronDaily()
        const tagId = tagService.listTags().find((t) => t.tag === 'vocab')!.id

        for (let i = 0; i < 6; i++) {
            const ev = eventService.addEvent({ tag: 'vocab', details: `d${i}` })
            expect(ev.status).toBe('done') // sub-events are done
        }
        // still not complete (6 < 7)
        let placeholder = eventRepo.find({
            tag_id: tagId,
            recurring: true,
        })[0]
        expect(placeholder.status).toBe('active')

        // 7th completes the cycle
        eventService.addEvent({ tag: 'vocab', details: 'd6' })
        placeholder = eventRepo.find({ tag_id: tagId, recurring: true })[0]
        expect(placeholder.status).toBe('done')
    })

    it('cron marks stale active cycle as overdue (habit only)', () => {
        tagService.createTag({ tag: 'gym', option: { recurring: { type: 'daily' }, repeat: { target: 1 } } })
        eventService.cronDaily()
        const tagId = tagService.listTags().find((t) => t.tag === 'gym')!.id
        // backdate the active placeholder to simulate a previous day
        db.prepare("UPDATE tracker_events SET created_at = '2020-01-01T00:00:00+08:00' WHERE tag_id = ? AND status='active'").run(tagId)

        eventService.cronDaily()
        const overdue = eventRepo.find({ tag_id: tagId, status: 'overdue' })
        expect(overdue.length).toBe(1)
        expect(overdue[0].status).toBe('overdue')
    })

    it('todo groups separate items', () => {
        const g = todoService.addGroup({ name: 'Passport' })
        todoService.addTodo({ todo_group_id: g.id, title: 'impl webauthn', priority: 'high' })
        const todos = todoService.listTodos({ group: 'Passport' })
        expect(todos.length).toBe(1)
        expect(todos[0].title).toBe('impl webauthn')
        expect(todos[0].priority).toBe('high')
    })
})
