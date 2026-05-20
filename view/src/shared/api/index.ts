import type {
    TrackerTag,
    TrackerEvent,
    DashboardStat,
    TodoGroup,
    TodoItem,
    GroupWithItems,
    LoginRequest,
    LoginResponse
} from './schema'

const BASE = ''

async function request<T>(path: string, options?: RequestInit): Promise<T> {
    const hasBody = options?.body != null
    const headers: Record<string, string> = {}
    if (hasBody) {
        headers['Content-Type'] = 'application/json'
    }
    const res = await fetch(`${BASE}${path}`, {
        headers: {
            ...headers,
            ...options?.headers
        },
        ...options
    })
    if (!res.ok) {
        const body = await res.text().catch(() => '')
        throw new Error(`API Error ${res.status}: ${body || res.statusText}`)
    }
    const json = await res.json()
    // Unwrap { ok: true, data: ... } envelope
    if (json && typeof json === 'object' && 'ok' in json && 'data' in json) {
        return json.data as T
    }
    return json as T
}

// Re-export types for convenience
export type {
    TrackerTag,
    TrackerEvent,
    DashboardStat,
    TodoGroup,
    TodoItem,
    GroupWithItems,
    LoginRequest,
    LoginResponse
}

// ==================== Tracker API ====================

export const TrackerAPI = {
    // Tags
    getTags(): Promise<TrackerTag[]> {
        return request('/api/tags')
    },

    createTag(data: {
        tag: string
        description?: string
        option?: {
            recurring?: { type?: 'daily' | 'weekly' | 'monthly' | null }
            repeat?: { target?: number }
        }
    }): Promise<TrackerTag> {
        return request('/api/tags', {
            method: 'POST',
            body: JSON.stringify(data)
        })
    },

    deleteTag(name: string): Promise<void> {
        return request(`/api/tags/${encodeURIComponent(name)}`, {
            method: 'DELETE'
        })
    },

    // Events
    getEvents(range?: string): Promise<TrackerEvent[]> {
        const params = range ? `?range=${encodeURIComponent(range)}` : ''
        return request(`/api/events${params}`)
    },

    checkIn(data: { tag: string; details?: string; mood?: string }): Promise<TrackerEvent> {
        return request('/api/events', {
            method: 'POST',
            body: JSON.stringify(data)
        })
    },

    deleteEvent(id: number): Promise<void> {
        return request(`/api/events/${id}`, {
            method: 'DELETE'
        })
    },

    // Dashboard
    getDashboard(): Promise<DashboardStat[]> {
        return request('/api/dashboard')
    },

    // Statistics
    getStatistics(query?: { tag?: string; since?: string }): Promise<DashboardStat[]> {
        const params = new URLSearchParams()
        if (query?.tag) params.set('tag', query.tag)
        if (query?.since) params.set('since', query.since)
        const qs = params.toString()
        return request(`/api/statistics${qs ? `?${qs}` : ''}`)
    }
}

// ==================== Kanban API ====================

export const KanbanAPI = {
    // Groups
    getGroups(): Promise<GroupWithItems[]> {
        return request('/api/groups')
    },

    createGroup(data: { name: string; description?: string; order_index?: number }): Promise<GroupWithItems> {
        return request('/api/groups', {
            method: 'POST',
            body: JSON.stringify(data)
        })
    },

    updateGroup(id: number, data: Partial<Pick<TodoGroup, 'name' | 'description' | 'order_index'>>): Promise<TodoGroup> {
        return request(`/api/groups/${id}`, {
            method: 'PUT',
            body: JSON.stringify(data)
        })
    },

    deleteGroup(id: number): Promise<void> {
        return request(`/api/groups/${id}`, {
            method: 'DELETE'
        })
    },

    archiveGroup(id: number): Promise<void> {
        return request(`/api/groups/${id}/archive`, { method: 'POST' })
    },

    unarchiveGroup(id: number): Promise<void> {
        return request(`/api/groups/${id}/unarchive`, { method: 'POST' })
    },

    // Todos
    createTodo(data: {
        todo_group_id: number
        parent_id?: number
        title: string
        description?: string
        due_date?: string
        priority?: 'low' | 'medium' | 'high'
        status?: 'pending' | 'doing' | 'done'
        order_index?: number
    }): Promise<TodoItem> {
        return request('/api/todos', {
            method: 'POST',
            body: JSON.stringify(data)
        })
    },

    updateTodo(id: number, data: Partial<Pick<TodoItem, 'title' | 'description' | 'due_date' | 'priority' | 'status' | 'order_index' | 'parent_id' | 'todo_group_id'>>): Promise<TodoItem> {
        return request(`/api/todos/${id}`, {
            method: 'PUT',
            body: JSON.stringify(data)
        })
    },

    deleteTodo(id: number): Promise<void> {
        return request(`/api/todos/${id}`, {
            method: 'DELETE'
        })
    },

    archiveTodo(id: number): Promise<void> {
        return request(`/api/todos/${id}/archive`, { method: 'POST' })
    },

    unarchiveTodo(id: number): Promise<void> {
        return request(`/api/todos/${id}/unarchive`, { method: 'POST' })
    },

    // History
    getTodoHistory(): Promise<TodoItem[]> {
        return request('/api/todos/history')
    }
}

// ==================== Auth API ====================

export const AuthAPI = {
    login(data: LoginRequest): Promise<LoginResponse> {
        return request('/api/login', {
            method: 'POST',
            body: JSON.stringify(data)
        })
    },

    logout(): Promise<void> {
        return request('/api/logout', { method: 'POST' })
    },

    check(): Promise<{ authenticated: boolean }> {
        return request('/api/check')
    }
}
