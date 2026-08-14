import { db } from '../util/db'
import { TrackerTag, CreateTagDTO, UpdateTagDTO } from '../types'
import { formatIso } from '../util/time'
import { parseOptions, stringifyOptions } from '../util/options'

export class TagRepo {
    create(dto: CreateTagDTO): TrackerTag {
        const now = formatIso()
        const options = stringifyOptions(dto.option ?? {})
        const info = db
            .prepare(
                `INSERT INTO tracker_tags (tag, description, options, created_at, updated_at)
                 VALUES (?, ?, ?, ?, ?)`
            )
            .run(dto.tag, dto.description ?? null, options, now, now)
        return this.findById(info.lastInsertRowid as number)!
    }

    findById(id: number): TrackerTag | undefined {
        return db
            .prepare('SELECT * FROM tracker_tags WHERE id = ? AND deleted_at IS NULL')
            .get(id) as TrackerTag | undefined
    }

    findByTag(tag: string): TrackerTag | undefined {
        return db
            .prepare('SELECT * FROM tracker_tags WHERE tag = ? AND deleted_at IS NULL')
            .get(tag) as TrackerTag | undefined
    }

    findAllActive(): TrackerTag[] {
        return db
            .prepare('SELECT * FROM tracker_tags WHERE deleted_at IS NULL ORDER BY id ASC')
            .all() as TrackerTag[]
    }

    update(tag: string, dto: UpdateTagDTO): void {
        const fields: string[] = []
        const values: any[] = []
        if (dto.description !== undefined) {
            fields.push('description = ?')
            values.push(dto.description)
        }
        if (dto.option !== undefined) {
            fields.push('options = ?')
            values.push(stringifyOptions(dto.option))
        }
        if (fields.length === 0) return
        fields.push('updated_at = ?')
        values.push(formatIso())
        values.push(tag)
        db.prepare(`UPDATE tracker_tags SET ${fields.join(', ')} WHERE tag = ? AND deleted_at IS NULL`).run(...values)
    }

    softDelete(tag: string): void {
        const now = formatIso()
        db.prepare('UPDATE tracker_tags SET deleted_at = ?, updated_at = ? WHERE tag = ?').run(now, now, tag)
    }
}

export const tagRepo = new TagRepo()
