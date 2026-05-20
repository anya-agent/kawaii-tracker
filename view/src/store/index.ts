import { create } from 'zustand'
import type { DashboardStat, TrackerTag, TrackerEvent, GroupWithItems } from '../shared/api/schema'
import { TrackerAPI, KanbanAPI } from '../shared/api'

// ==================== Tracker Store ====================

interface TrackerState {
    // Data
    stats: DashboardStat[]
    tags: TrackerTag[]
    events: TrackerEvent[]

    // Loading states
    statsLoading: boolean
    tagsLoading: boolean
    eventsLoading: boolean

    // Actions
    fetchStats: () => Promise<void>
    fetchTags: () => Promise<void>
    fetchEvents: (range?: string) => Promise<void>

    checkIn: (tag: string, details?: string, mood?: string) => Promise<void>
    createTag: (data: Parameters<typeof TrackerAPI.createTag>[0]) => Promise<void>
    deleteTag: (name: string) => Promise<void>
    deleteEvent: (id: number) => Promise<void>
}

export const useTrackerStore = create<TrackerState>((set, get) => ({
    stats: [],
    tags: [],
    events: [],

    statsLoading: false,
    tagsLoading: false,
    eventsLoading: false,

    fetchStats: async () => {
        set({ statsLoading: true })
        try {
            const data = await TrackerAPI.getDashboard()
            set({ stats: data })
        } catch (e) {
            console.error(e)
        } finally {
            set({ statsLoading: false })
        }
    },

    fetchTags: async () => {
        set({ tagsLoading: true })
        try {
            const data = await TrackerAPI.getTags()
            set({ tags: data })
        } catch (e) {
            console.error(e)
        } finally {
            set({ tagsLoading: false })
        }
    },

    fetchEvents: async (range?: string) => {
        set({ eventsLoading: true })
        try {
            const data = await TrackerAPI.getEvents(range)
            set({ events: data })
        } catch (e) {
            console.error(e)
        } finally {
            set({ eventsLoading: false })
        }
    },

    checkIn: async (tag, details, mood) => {
        await TrackerAPI.checkIn({
            tag,
            details: details?.trim() || undefined,
            mood: mood?.trim() || undefined
        })
        // Refresh stats and events after check-in
        await Promise.all([get().fetchStats(), get().fetchEvents()])
    },

    createTag: async (data) => {
        await TrackerAPI.createTag(data)
        await get().fetchTags()
    },

    deleteTag: async (name) => {
        await TrackerAPI.deleteTag(name)
        await get().fetchTags()
    },

    deleteEvent: async (id) => {
        await TrackerAPI.deleteEvent(id)
        await get().fetchEvents()
    }
}))

// ==================== Kanban Store ====================

interface KanbanState {
    groups: GroupWithItems[]
    loading: boolean

    fetchGroups: () => Promise<void>
    createGroup: (name: string, description?: string) => Promise<void>
    updateGroup: (id: number, data: Parameters<typeof KanbanAPI.updateGroup>[1]) => Promise<void>
    deleteGroup: (id: number) => Promise<void>
    archiveGroup: (id: number) => Promise<void>
    unarchiveGroup: (id: number) => Promise<void>

    createTodo: (data: Parameters<typeof KanbanAPI.createTodo>[0]) => Promise<void>
    updateTodo: (id: number, data: Parameters<typeof KanbanAPI.updateTodo>[1]) => Promise<void>
    deleteTodo: (id: number) => Promise<void>
    archiveTodo: (id: number) => Promise<void>
    unarchiveTodo: (id: number) => Promise<void>
}

export const useKanbanStore = create<KanbanState>((set, get) => ({
    groups: [],
    loading: false,

    fetchGroups: async () => {
        set({ loading: true })
        try {
            const data = await KanbanAPI.getGroups()
            set({ groups: data })
        } catch (e) {
            console.error(e)
        } finally {
            set({ loading: false })
        }
    },

    createGroup: async (name, description) => {
        await KanbanAPI.createGroup({ name, description })
        await get().fetchGroups()
    },

    updateGroup: async (id, data) => {
        await KanbanAPI.updateGroup(id, data)
        await get().fetchGroups()
    },

    deleteGroup: async (id) => {
        await KanbanAPI.deleteGroup(id)
        await get().fetchGroups()
    },

    archiveGroup: async (id) => {
        await KanbanAPI.archiveGroup(id)
        await get().fetchGroups()
    },

    unarchiveGroup: async (id) => {
        await KanbanAPI.unarchiveGroup(id)
        await get().fetchGroups()
    },

    createTodo: async (data) => {
        await KanbanAPI.createTodo(data)
        await get().fetchGroups()
    },

    updateTodo: async (id, data) => {
        await KanbanAPI.updateTodo(id, data)
        await get().fetchGroups()
    },

    deleteTodo: async (id) => {
        await KanbanAPI.deleteTodo(id)
        await get().fetchGroups()
    },

    archiveTodo: async (id) => {
        await KanbanAPI.archiveTodo(id)
        await get().fetchGroups()
    },

    unarchiveTodo: async (id) => {
        await KanbanAPI.unarchiveTodo(id)
        await get().fetchGroups()
    }
}))
