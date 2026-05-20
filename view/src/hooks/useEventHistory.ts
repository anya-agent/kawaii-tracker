import { useState, useEffect, useCallback, useMemo } from 'react'
import { TrackerAPI } from '../shared/api'
import type { TrackerEvent, DashboardStat, TrackerTag } from '../shared/api/schema'

export function useEventHistory() {
    const [events, setEvents] = useState<TrackerEvent[]>([])
    const [dashboard, setDashboard] = useState<DashboardStat[]>([])
    const [allTags, setAllTags] = useState<TrackerTag[]>([])
    const [range, setRange] = useState('today')
    const [selectedTag, setSelectedTag] = useState<string>('all')
    const [loading, setLoading] = useState(true)

    const loadData = useCallback(async () => {
        try {
            setLoading(true)
            const [evts, dash, tgs] = await Promise.all([
                TrackerAPI.getEvents(range),
                TrackerAPI.getDashboard(),
                TrackerAPI.getTags()
            ])
            setEvents(evts)
            setDashboard(dash)
            setAllTags(tgs)
        } catch (e) {
            console.error(e)
        } finally {
            setLoading(false)
        }
    }, [range])

    useEffect(() => {
        void loadData()
    }, [loadData])

    const filteredEvents = useMemo(() => {
        let filtered = events
        if (selectedTag !== 'all') {
            filtered = filtered.filter(e => e.tag_name === selectedTag)
        }
        return filtered.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    }, [events, selectedTag])

    const deleteEvent = async (eventId: number) => {
        await TrackerAPI.deleteEvent(eventId)
        await loadData()
    }

    const addEvent = async (tag: string, details?: string, mood?: string) => {
        await TrackerAPI.checkIn({
            tag,
            details: details?.trim() || undefined,
            mood: mood?.trim() || undefined
        })
        await loadData()
    }

    return {
        events: filteredEvents,
        dashboard,
        allTags,
        range,
        setRange,
        selectedTag,
        setSelectedTag,
        loading,
        refresh: loadData,
        deleteEvent,
        addEvent
    }
}
