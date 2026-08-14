// ===== Entity types (mirror DB tables) =====

export type RecurringType = 'daily' | 'weekly' | 'monthly' | null

export interface Option {
    recurring?: {
        type?: RecurringType
        weekdays?: number[]
    }
    repeat?: {
        target?: number
    }
}

export interface TrackerTag {
    id: number
    tag: string
    description: string | null
    options: string // JSON string
    created_at: string
    updated_at: string
    deleted_at: string | null
}

export type HabitStatus = 'active' | 'done' | 'overdue'

export interface TrackerEvent {
    id: number
    tag_id: number
    parent_id: number | null
    details: string | null
    mood: string | null
    completed_at: string | null
    recurring_mark: number // 1 = cycle placeholder, 0 = ordinary/sub
    status: HabitStatus
    created_at: string
    updated_at: string
    deleted_at: string | null
}

export interface TodoGroup {
    id: number
    name: string
    order_index: number
    created_at: string
    updated_at: string
    deleted_at: string | null
    archived_at: string | null
}

export type TodoStatus = 'pending' | 'doing' | 'done'
export type TodoPriority = 'low' | 'medium' | 'high'

export interface TodoItem {
    id: number
    todo_group_id: number
    parent_id: number | null
    title: string
    description: string | null
    due_date: string | null
    priority: TodoPriority
    status: TodoStatus
    order_index: number
    created_at: string
    updated_at: string
    deleted_at: string | null
    archived_at: string | null
}

// ===== DTOs =====

export interface CreateTagDTO {
    tag: string
    description?: string
    option?: Option
}

export interface UpdateTagDTO {
    description?: string
    option?: Option
}

export interface CreateEventDTO {
    tag: string
    details?: string
    mood?: string
}

export interface UpdateEventDTO {
    details?: string
    mood?: string
}

export interface CreateTodoGroupDTO {
    name: string
    order_index?: number
}

export interface UpdateTodoGroupDTO {
    name?: string
    order_index?: number
}

export interface CreateTodoItemDTO {
    todo_group_id: number
    parent_id?: number
    title: string
    description?: string
    due_date?: string
    priority?: TodoPriority
    status?: TodoStatus
    order_index?: number
}

export interface UpdateTodoItemDTO {
    todo_group_id?: number
    parent_id?: number
    title?: string
    description?: string
    due_date?: string
    priority?: TodoPriority
    status?: TodoStatus
    order_index?: number
}

// ===== Query (unified Query Engine input) =====

export interface QueryDTO {
    tag?: string
    group?: string
    range?: string // today|yesterday|this_week|this_month|all
    since?: string
    until?: string
    completed?: boolean
    type?: 'recurring' | 'oneoff' | 'all'
    status?: string
    priority?: string
    limit?: number
}

// ===== Stats =====

export interface TagStats {
    tag_id: number
    tag: string
    recurring_type: RecurringType
    first_completed_at: string | null
    total_completed_cycles: number
    current_daily_streak: number
    longest_daily_streak: number
    current_weekly_streak: number
    longest_weekly_streak: number
    current_monthly_streak: number
    longest_monthly_streak: number
}
