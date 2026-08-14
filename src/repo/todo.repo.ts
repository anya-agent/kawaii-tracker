import { db } from '../util/db'
import { TodoItem, CreateTodoItemDTO, UpdateTodoItemDTO } from '../types'
import { formatIso } from '../util/time'

export interface TodoQueryFilters {
    group_id?: number
    status?: string
    priority?: string
    due_before?: string
    due_after?: string
    parent_only?: boolean
    limit?: number
}

export class TodoRepo {
    create(dto: CreateTodoItemDTO): TodoItem {
        const now = formatIso()
        const info = db
            .prepare(
                `INSERT INTO todo_items
                 (todo_group_id, parent_id, title, description, due_date, priority, status, order_index, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            )
            .run(
                dto.todo_group_id,
                dto.parent_id ?? null,
                dto.title,
                dto.description ?? null,
                dto.due_date ?? null,
                dto.priority ?? 'medium',
                dto.status ?? 'pending',
                dto.order_index ?? 0,
                now,
                now
            )
        return this.findById(info.lastInsertRowid as number)!
    }

    findById(id: number): TodoItem | undefined {
        return db
            .prepare('SELECT * FROM todo_items WHERE id = ? AND deleted_at IS NULL')
            .get(id) as TodoItem | undefined
    }

    find(filters: TodoQueryFilters = {}): (TodoItem & { group_name: string })[] {
        let sql =
            'SELECT i.*, g.name AS group_name FROM todo_items i JOIN todo_groups g ON i.todo_group_id = g.id WHERE i.deleted_at IS NULL AND g.deleted_at IS NULL'
        const values: any[] = []
        if (filters.group_id !== undefined) {
            sql += ' AND i.todo_group_id = ?'
            values.push(filters.group_id)
        }
        if (filters.status) {
            sql += ' AND i.status = ?'
            values.push(filters.status)
        }
        if (filters.priority) {
            sql += ' AND i.priority = ?'
            values.push(filters.priority)
        }
        if (filters.due_before) {
            sql += ' AND i.due_date <= ?'
            values.push(filters.due_before)
        }
        if (filters.due_after) {
            sql += ' AND i.due_date >= ?'
            values.push(filters.due_after)
        }
        if (filters.parent_only) {
            sql += ' AND i.parent_id IS NULL'
        }
        sql += ' ORDER BY i.order_index ASC, i.id ASC'
        if (filters.limit) {
            sql += ' LIMIT ?'
            values.push(filters.limit)
        }
        return db.prepare(sql).all(...values) as (TodoItem & { group_name: string })[]
    }

    update(id: number, dto: UpdateTodoItemDTO): void {
        const fields: string[] = []
        const values: any[] = []
        const map: [keyof UpdateTodoItemDTO, string][] = [
            ['todo_group_id', 'todo_group_id'],
            ['parent_id', 'parent_id'],
            ['title', 'title'],
            ['description', 'description'],
            ['due_date', 'due_date'],
            ['priority', 'priority'],
            ['status', 'status'],
            ['order_index', 'order_index'],
        ]
        for (const [key, col] of map) {
            if (dto[key] !== undefined) {
                fields.push(`${col} = ?`)
                values.push(dto[key])
            }
        }
        if (fields.length === 0) return
        fields.push('updated_at = ?')
        values.push(formatIso())
        values.push(id)
        db.prepare(`UPDATE todo_items SET ${fields.join(', ')} WHERE id = ? AND deleted_at IS NULL`).run(...values)
    }

    softDelete(id: number): void {
        const now = formatIso()
        db.prepare('UPDATE todo_items SET deleted_at = ?, updated_at = ? WHERE id = ?').run(now, now, id)
    }
}

export const todoRepo = new TodoRepo()
