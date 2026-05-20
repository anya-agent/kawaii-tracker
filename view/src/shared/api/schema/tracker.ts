// Tracker domain types

export interface TrackerTag {
    id: number
    tag: string
    description?: string
    option?: {
        recurring?: { type?: 'daily' | 'weekly' | 'monthly' | null }
        repeat?: { target?: number }
    }
    options?: string
    created_at: string
    updated_at?: string
}

export interface TrackerEvent {
    id: number
    tag_name: string
    details?: string
    mood?: string
    recurring_mark: number
    parent_id?: number | null
    completed_at?: string | null
    created_at: string
    updated_at?: string
}

export interface DashboardStat {
    tag: string
    description?: string
    type: string
    target: number
    period_completed: number
    period_progress: string
    period_done: boolean
    daily_streak: number
    weekly_streak: number
    monthly_streak: number
    longest_daily_streak: number
    total_days: number
}
