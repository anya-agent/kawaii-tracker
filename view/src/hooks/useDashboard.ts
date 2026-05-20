import { useState, useEffect, useCallback } from 'react'
import { TrackerAPI, KanbanAPI } from '../shared/api'
import type { DashboardStat, TrackerEvent, TodoItem, GroupWithItems } from '../shared/api/schema'

export function useDashboard() {
    const [stats, setStats] = useState<DashboardStat[]>([])
    const [pendingTodos, setPendingTodos] = useState<(TodoItem & { group_name?: string })[]>([])
    const [allItems, setAllItems] = useState<(TodoItem & { group_name?: string })[]>([])
    const [events, setEvents] = useState<TrackerEvent[]>([])
    const [loading, setLoading] = useState(true)

    const loadData = useCallback(async () => {
        try {
            setLoading(true)
            const data = await TrackerAPI.getDashboard()
            setStats(data)

            const eventsData = await TrackerAPI.getEvents('30d')
            setEvents(eventsData)

            const groups = await KanbanAPI.getGroups()
            const flattedItems = groups
                .flatMap((g: GroupWithItems) => (g.items ?? []).map((item: TodoItem) => ({ ...item, group_name: g.group.name })))
            setAllItems(flattedItems)

            const pending = flattedItems
                .filter((i: TodoItem) => i.status !== 'done')
                .sort((a: TodoItem & { group_name?: string }, b: TodoItem & { group_name?: string }) => {
                    const pMap: Record<string, number> = { high: 3, medium: 2, low: 1 }
                    const pDiff = (pMap[b.priority ?? 'low'] || 0) - (pMap[a.priority ?? 'low'] || 0)
                    if (pDiff !== 0) return pDiff
                    if (a.due_date && b.due_date) return new Date(a.due_date).getTime() - new Date(b.due_date).getTime()
                    if (a.due_date) return -1
                    if (b.due_date) return 1
                    return 0
                })
                .slice(0, 5)
            setPendingTodos(pending)
        } catch (e) {
            console.error(e)
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        void loadData()
    }, [loadData])

    const totalStreak = stats.reduce((sum, s) => sum + s.daily_streak, 0)
    const totalCheckins = stats.reduce((sum, s) => sum + s.total_days, 0)
    const completedToday = stats.filter(s => s.period_done).length
    const completionRate = stats.length > 0 ? Math.round((completedToday / stats.length) * 100) : 0

    return {
        stats,
        events,
        pendingTodos,
        allItems,
        loading,
        refresh: loadData,
        totalStreak,
        totalCheckins,
        completedToday,
        completionRate
    }
}
