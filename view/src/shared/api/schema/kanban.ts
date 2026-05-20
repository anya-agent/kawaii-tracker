// Kanban domain types

export interface TodoGroup {
    id: number
    name: string
    description?: string
    order_index: number
    created_at: string
    updated_at?: string
}

export interface TodoItem {
    id: number
    todo_group_id: number
    parent_id?: number | null
    title: string
    description?: string
    due_date?: string
    priority?: 'low' | 'medium' | 'high'
    status: 'pending' | 'doing' | 'done'
    order_index: number
    created_at: string
    updated_at?: string
}

export interface GroupWithItems {
    group: TodoGroup
    items: TodoItem[]
}
