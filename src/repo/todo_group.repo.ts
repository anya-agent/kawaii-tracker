import { db } from '../util/db'
import { TodoGroup, CreateTodoGroupDTO, UpdateTodoGroupDTO } from '../types'
import { formatIso } from '../util/time'

export class TodoGroupRepo {
    create(dto: CreateTodoGroupDTO): TodoGroup {
        const now = formatIso()
        const order = dto.order_index ?? -1
        const info = db
            .prepare('INSERT INTO todo_groups (name, order_index, created_at, updated_at) VALUES (?, ?, ?, ?)')
            .run(dto.name, order, now, now)
        return this.findById(info.lastInsertRowid as number)!
    }

    findById(id: number): TodoGroup | undefined {
        return db
            .prepare('SELECT * FROM todo_groups WHERE id = ? AND deleted_at IS NULL')
            .get(id) as TodoGroup | undefined
    }

    findByName(name: string): TodoGroup | undefined {
        return db
            .prepare('SELECT * FROM todo_groups WHERE name = ? AND deleted_at IS NULL')
            .get(name) as TodoGroup | undefined
    }

    findAllActive(): TodoGroup[] {
        return db
            .prepare('SELECT * FROM todo_groups WHERE deleted_at IS NULL ORDER BY order_index ASC, id ASC')
            .all() as TodoGroup[]
    }

    update(id: number, dto: UpdateTodoGroupDTO): void {
        const fields: string[] = []
        const values: any[] = []
        if (dto.name !== undefined) {
            fields.push('name = ?')
            values.push(dto.name)
        }
        if (dto.order_index !== undefined) {
            fields.push('order_index = ?')
            values.push(dto.order_index)
        }
        if (fields.length === 0) return
        fields.push('updated_at = ?')
        values.push(formatIso())
        values.push(id)
        db.prepare(`UPDATE todo_groups SET ${fields.join(', ')} WHERE id = ? AND deleted_at IS NULL`).run(...values)
    }

    softDelete(id: number): void {
        const now = formatIso()
        db.prepare('UPDATE todo_groups SET deleted_at = ?, updated_at = ? WHERE id = ?').run(now, now, id)
    }
}

export const todoGroupRepo = new TodoGroupRepo()
