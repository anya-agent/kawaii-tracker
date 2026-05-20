import { useState, useEffect, useCallback, useMemo } from 'react'
import { KanbanAPI } from '../shared/api'
import type { TodoGroup, TodoItem, GroupWithItems } from '../shared/api/schema'

export function useKanbanBoard() {
    const [groups, setGroups] = useState<GroupWithItems[]>([])
    const [loading, setLoading] = useState(true)

    const loadGroups = useCallback(async () => {
        try {
            setLoading(true)
            const data = await KanbanAPI.getGroups()
            setGroups(data)
        } catch (e) {
            console.error(e)
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        void loadGroups()
    }, [loadGroups])

    // Group CRUD
    const createGroup = async (name: string) => {
        await KanbanAPI.createGroup({ name })
        await loadGroups()
    }

    const updateGroup = async (id: number, updates: Partial<TodoGroup>) => {
        await KanbanAPI.updateGroup(id, updates)
        await loadGroups()
    }

    const deleteGroup = async (id: number) => {
        await KanbanAPI.deleteGroup(id)
        await loadGroups()
    }

    const archiveGroup = async (id: number) => {
        await KanbanAPI.archiveGroup(id)
        await loadGroups()
    }

    const unarchiveGroup = async (id: number) => {
        await KanbanAPI.unarchiveGroup(id)
        await loadGroups()
    }

    // Todo CRUD
    const createTodo = async (data: {
        todo_group_id: number
        parent_id?: number
        title: string
        description?: string
        due_date?: string
        priority?: 'low' | 'medium' | 'high'
        status?: 'pending' | 'doing' | 'done'
        order_index?: number
    }) => {
        const newTodo = await KanbanAPI.createTodo(data)
        // Optimistic update
        setGroups(prev =>
            prev.map(g => {
                if (g.group.id === data.todo_group_id) {
                    return { ...g, items: [...g.items, newTodo] }
                }
                return g
            })
        )
        return newTodo
    }

    const updateTodo = async (id: number, updates: Partial<TodoItem>) => {
        const updatedTodo = await KanbanAPI.updateTodo(id, updates)
        setGroups(prev =>
            prev.map(g => ({
                ...g,
                items: g.items.map((item: TodoItem) => (item.id === id ? { ...item, ...updatedTodo } : item))
            }))
        )
        return updatedTodo
    }

    const deleteTodo = async (id: number) => {
        await KanbanAPI.deleteTodo(id)
        setGroups(prev =>
            prev.map(g => ({
                ...g,
                items: g.items.filter((i: TodoItem) => i.id !== id)
            }))
        )
    }

    const archiveTodo = async (id: number) => {
        await KanbanAPI.archiveTodo(id)
        setGroups(prev =>
            prev.map(g => ({
                ...g,
                items: g.items.filter((i: TodoItem) => i.id !== id)
            }))
        )
    }

    const unarchiveTodo = async (id: number) => {
        await KanbanAPI.unarchiveTodo(id)
        await loadGroups()
    }

    // Build set of todo IDs that have children (for nesting prevention)
    const todosWithChildren = useMemo(() => {
        const allItems = groups.flatMap(g => g.items)
        const parentIds = new Set<number>()
        allItems.forEach((item: TodoItem) => {
            if (item.parent_id) parentIds.add(item.parent_id)
        })
        return parentIds
    }, [groups])

    return {
        groups,
        setGroups,
        loading,
        refresh: loadGroups,
        createGroup,
        updateGroup,
        deleteGroup,
        archiveGroup,
        unarchiveGroup,
        createTodo,
        updateTodo,
        deleteTodo,
        archiveTodo,
        unarchiveTodo,
        todosWithChildren
    }
}
