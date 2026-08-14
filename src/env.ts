import { config } from 'dotenv'

config({ quiet: true })

export const REFRESH_TIME = process.env.REFRESH_TIME || '04:00'
export const DB_PATH = process.env.DB_PATH || '~/.data/tracker.db'
