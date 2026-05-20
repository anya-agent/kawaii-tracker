// Statistic domain types

export interface StatisticItem {
    tag: string
    current_streak: number
    longest_streak: number
    total_checkin_days: number
    first_checkin_at?: string | null
}