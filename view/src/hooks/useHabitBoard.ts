import { useEffect, useMemo } from 'react'
import { useTrackerStore } from '../store'

export function useHabitBoard() {
    const stats = useTrackerStore(s => s.stats)
    const loading = useTrackerStore(s => s.statsLoading)
    const fetchStats = useTrackerStore(s => s.fetchStats)
    const checkIn = useTrackerStore(s => s.checkIn)

    useEffect(() => {
        void fetchStats()
    }, [fetchStats])

    const dailyTags = useMemo(() => stats.filter(t => t.type === 'daily'), [stats])
    const weeklyTags = useMemo(() => stats.filter(t => t.type === 'weekly'), [stats])
    const otherTags = useMemo(() => stats.filter(t => t.type !== 'daily' && t.type !== 'weekly'), [stats])

    const totalStreak = useMemo(() => stats.reduce((sum, s) => sum + s.daily_streak, 0), [stats])
    const totalCheckins = useMemo(() => stats.reduce((sum, s) => sum + s.total_days, 0), [stats])
    const completedToday = useMemo(() => stats.filter(s => s.period_done).length, [stats])

    return {
        stats,
        loading,
        refresh: fetchStats,
        checkIn,
        dailyTags,
        weeklyTags,
        otherTags,
        totalStreak,
        totalCheckins,
        completedToday
    }
}