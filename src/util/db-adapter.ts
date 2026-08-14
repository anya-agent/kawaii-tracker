/**
 * Database abstraction layer.
 *
 * Provides a single, minimal interface over the SQLite driver so the repo layer
 * never depends on a specific runtime. Two adapters are supported:
 *   - better-sqlite3 (Node)
 *   - bun:sqlite (Bun)
 *
 * Runtime detection is automatic: if `Bun` is available we use bun:sqlite,
 * otherwise we fall back to better-sqlite3.
 */

export interface DbStatement {
    get(...params: any[]): any
    all(...params: any[]): any[]
    run(...params: any[]): { changes: number; lastInsertRowid: number | bigint }
}

export interface DbConnection {
    prepare(sql: string): DbStatement
    exec(sql: string): void
}

export interface LastInsertRowid {
    lastInsertRowid: number | bigint
}

/** The active database driver. Repos import this instead of a concrete lib. */
export let db: DbConnection

/**
 * Selects the driver at module load time and initializes the schema.
 * The `initSchema` callback runs the DDL once the connection is ready.
 */
export function createDb(dbPath: string, initSchema: (db: DbConnection) => void): void {
    if (typeof (globalThis as any).Bun !== 'undefined') {
        db = createBunSqliteDb(dbPath)
    } else {
        db = createBetterSqliteDb(dbPath)
    }
    initSchema(db)
}

function createBunSqliteDb(dbPath: string): DbConnection {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { Database } = require('bun:sqlite') as typeof import('bun:sqlite')
    const conn = new Database(dbPath)
    conn.run('PRAGMA journal_mode = WAL')
    conn.run('PRAGMA foreign_keys = ON')
    return connectionFrom(conn)
}

function createBetterSqliteDb(dbPath: string): DbConnection {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const Database = require('better-sqlite3') as typeof import('better-sqlite3')
    const conn = new Database(dbPath)
    conn.pragma('journal_mode = WAL')
    conn.pragma('foreign_keys = ON')
    return connectionFrom(conn)
}

function connectionFrom(conn: any): DbConnection {
    return {
        prepare(sql: string): DbStatement {
            const stmt = conn.prepare(sql)
            return {
                get: (...params: any[]) => stmt.get(...params),
                all: (...params: any[]) => stmt.all(...params),
                run: (...params: any[]) => {
                    const r = stmt.run(...params)
                    return {
                        changes: Number(r.changes ?? 0),
                        lastInsertRowid: r.lastInsertRowid ?? 0,
                    }
                },
            }
        },
        exec(sql: string): void {
            conn.exec(sql)
        },
    }
}
