import * as path from 'path'
import * as os from 'os'
import * as fs from 'fs'
import { DB_PATH } from '../env'
import { createDb, db } from './db-adapter'

const rawPath = DB_PATH
const expandedPath = rawPath.replace(/^~/, os.homedir())
const dbPath = path.isAbsolute(expandedPath) ? expandedPath : path.resolve(os.homedir(), expandedPath)

const dir = path.dirname(dbPath)
if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true })
}

createDb(dbPath, (conn) => {
    conn.exec(`
        CREATE TABLE IF NOT EXISTS tracker_tags (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            tag TEXT UNIQUE NOT NULL,
            description TEXT,
            options TEXT NOT NULL DEFAULT '{"recurring":{"type":null},"repeat":{"target":1}}',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            deleted_at TEXT
        );

        CREATE TABLE IF NOT EXISTS tracker_events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            tag_id INTEGER NOT NULL,
            parent_id INTEGER,
            details TEXT,
            mood TEXT,
            completed_at TEXT,
            recurring_mark INTEGER NOT NULL DEFAULT 0,
            status TEXT NOT NULL DEFAULT 'active',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            deleted_at TEXT,
            FOREIGN KEY(tag_id) REFERENCES tracker_tags(id),
            FOREIGN KEY(parent_id) REFERENCES tracker_events(id)
        );

        CREATE TABLE IF NOT EXISTS todo_groups (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            order_index INTEGER NOT NULL DEFAULT -1,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            deleted_at TEXT,
            archived_at TEXT
        );

        CREATE TABLE IF NOT EXISTS todo_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            todo_group_id INTEGER NOT NULL,
            parent_id INTEGER,
            title TEXT NOT NULL,
            description TEXT,
            due_date TEXT,
            priority TEXT NOT NULL DEFAULT 'medium',
            status TEXT NOT NULL DEFAULT 'pending',
            order_index INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            deleted_at TEXT,
            archived_at TEXT,
            FOREIGN KEY(todo_group_id) REFERENCES todo_groups(id),
            FOREIGN KEY(parent_id) REFERENCES todo_items(id)
        );

        CREATE INDEX IF NOT EXISTS idx_events_tag ON tracker_events(tag_id);
        CREATE INDEX IF NOT EXISTS idx_events_parent ON tracker_events(parent_id);
        CREATE INDEX IF NOT EXISTS idx_todo_group ON todo_items(todo_group_id);
    `)

    // migrations (idempotent)
    migrate(conn)
})

function tableColumns(conn: any, table: string): string[] {
    return (conn.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((c) => c.name)
}

function addColumnIfMissing(conn: any, table: string, column: string, definition: string) {
    const cols = tableColumns(conn, table)
    if (!cols.includes(column)) {
        conn.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`)
    }
}

function migrate(conn: any) {
    addColumnIfMissing(conn, 'tracker_events', 'status', "TEXT NOT NULL DEFAULT 'active'")
}

export { db }
