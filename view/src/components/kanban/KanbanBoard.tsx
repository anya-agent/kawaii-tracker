import { useState, useEffect, useMemo } from 'react'
import styled from '@emotion/styled'
import {
    DndContext,
    DragOverlay,
    closestCorners,
    KeyboardSensor,
    PointerSensor,
    useSensor,
    useSensors
} from '@dnd-kit/core'
import type { DragStartEvent, DragOverEvent, DragEndEvent } from '@dnd-kit/core'
import { SortableContext, horizontalListSortingStrategy, arrayMove } from '@dnd-kit/sortable'
import { KanbanAPI } from '../../shared/api'
import type { GroupWithItems, TodoItem, TodoGroup } from '../../shared/api/schema'
import { KanbanColumn } from './KanbanColumn'
import { KanbanCard } from './KanbanCard'
import { SubTodoModal } from './SubTodoModal'
import { Plus } from 'lucide-react'
import { Modal } from '../shared/Modal'
import { FormGroup, ButtonGroup, Button } from '../shared/Form'

const BoardContainer = styled.div`
    display: flex;
    gap: ${({ theme }) => theme.spacing(3)};
    overflow-x: auto;
    height: 100%;
    padding-bottom: ${({ theme }) => theme.spacing(2)};
    align-items: flex-start;

    @media (max-width: 768px) {
        flex-direction: column;
        overflow-x: hidden;
        align-items: stretch;
    }
`

const AddGroupButton = styled.button`
    min-width: 300px;
    max-width: 500px;
    width: 100%;
    height: 60px;
    background-color: transparent;
    border: 2px dashed ${({ theme }) => theme.colors.border};
    border-radius: ${({ theme }) => theme.borderRadius.medium};
    display: flex;
    align-items: center;
    justify-content: center;
    gap: ${({ theme }) => theme.spacing(1)};
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: 1rem;
    font-weight: 600;
    transition: ${({ theme }) => theme.transitions.default};

    &:hover {
        border-color: ${({ theme }) => theme.colors.primary};
        color: ${({ theme }) => theme.colors.primary};
        background-color: ${({ theme }) => theme.colors.sidebarHover};
    }

    @media (max-width: 768px) {
        min-width: unset;
        width: 100%;
    }
`

const DragOverlayGroup = styled.div`
    width: 300px;
    min-width: 300px;
    background-color: ${({ theme }) => theme.colors.surface};
    border: 2px solid ${({ theme }) => theme.colors.primary};
    border-radius: ${({ theme }) => theme.borderRadius.medium};
    padding: ${({ theme }) => theme.spacing(3)};
    box-shadow: ${({ theme }) => theme.shadows.hover};

    h3 {
        margin: 0;
        color: ${({ theme }) => theme.colors.text};
        font-weight: 700;
    }

    @media (max-width: 768px) {
        width: 100%;
        min-width: unset;
    }
`

export function KanbanBoard() {
    const [groups, setGroups] = useState<GroupWithItems[]>([])
    const [activeItem, setActiveItem] = useState<TodoItem | null>(null)
    const [activeGroup, setActiveGroup] = useState<TodoGroup | null>(null)

    const [isGroupModalOpen, setIsGroupModalOpen] = useState(false)
    const [isTodoModalOpen, setIsTodoModalOpen] = useState(false)
    const [groupName, setGroupName] = useState('')
    const [todoForm, setTodoForm] = useState<Partial<TodoItem>>({})
    const [activeGroupId, setActiveGroupId] = useState<number | null>(null)
    const [editingTodoId, setEditingTodoId] = useState<number | null>(null)
    const [activeParentId, setActiveParentId] = useState<number | null>(null)
    const [isSubTodoModalOpen, setIsSubTodoModalOpen] = useState(false)
    const [subTodoParent, setSubTodoParent] = useState<TodoItem | null>(null)

    useEffect(() => {
        KanbanAPI.getGroups().then(setGroups).catch(console.error)
    }, [])

    const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
        useSensor(KeyboardSensor)
    )

    // Build set of todo IDs that have children (for nesting prevention)
    const todosWithChildren = useMemo(() => {
        const allItems = groups.map(g => g.items).flat()
        const parentIds = new Set<number>()
        allItems.forEach(item => {
            if (item.parent_id) parentIds.add(item.parent_id)
        })
        return parentIds
    }, [groups])

    const handleDragStart = (event: DragStartEvent) => {
        const { active } = event
        const type = active.data.current?.type
        if (type === 'TodoItem') {
            setActiveItem(active.data.current?.item as TodoItem)
        } else if (type === 'SubTask') {
            setActiveItem(active.data.current?.item as TodoItem)
        } else if (type === 'Column') {
            setActiveGroup(active.data.current?.group as TodoGroup)
        }
    }

    /**
     * Resolve a drag ID to the actual TodoItem.
     * IDs can be plain number (top-level todo) or `sub-{id}` (subtask).
     */
    const resolveItem = (id: string | number, items: TodoItem[]): TodoItem | undefined => {
        const strId = String(id)
        if (strId.startsWith('sub-')) {
            const realId = parseInt(strId.slice(4), 10)
            return items.find(i => i.id === realId)
        }
        return items.find(i => i.id.toString() === strId)
    }

    const handleDragOver = (event: DragOverEvent) => {
        const { active, over } = event
        if (!over) return

        const activeId = active.id
        const overId = over.id

        if (activeId === overId) return

        const isActiveColumn = active.data.current?.type === 'Column'
        const isOverColumn = over.data.current?.type === 'Column'

        // --- Column reordering ---
        if (isActiveColumn && isOverColumn) {
            setGroups(prev => {
                const oldIndex = prev.findIndex(g => `column-${g.group.id}` === activeId)
                const newIndex = prev.findIndex(g => `column-${g.group.id}` === overId)
                if (oldIndex === -1 || newIndex === -1) return prev
                return arrayMove(prev, oldIndex, newIndex)
            })
            return
        }

        const isActiveTask = active.data.current?.type === 'TodoItem'
        const isActiveSubTask = active.data.current?.type === 'SubTask'
        const isOverTask = over.data.current?.type === 'TodoItem'
        const isOverSubTask = over.data.current?.type === 'SubTask'

        if (!isActiveTask && !isActiveSubTask) return

        setGroups(prev => {
            const allItems = prev.map(g => g.items).flat()
            const activeItem = resolveItem(activeId, allItems)
            if (!activeItem) return prev

            // Dragging over a Todo (top-level card or its drop zone)
            if (isOverTask) {
                const overItem = resolveItem(overId, allItems)
                if (!overItem) return prev

                // Prevent nesting: if the dragged item has children, it cannot become a subtask
                const draggedHasChildren = allItems.some(i => i.parent_id === activeItem.id)
                if (draggedHasChildren) return prev

                // SubTask dragged over a Todo → become its SubTask
                if (isActiveSubTask || activeItem.parent_id) {
                    if (activeItem.id === overItem.id) return prev
                    const newGroups = [...prev]
                    const sourceGroup = newGroups.find(g => g.group.id === activeItem.todo_group_id)!
                    const targetGroup = newGroups.find(g => g.group.id === overItem.todo_group_id)!

                    // Remove from source
                    sourceGroup.items = sourceGroup.items.filter(i => i.id !== activeItem.id)

                    // Reparent to the target todo
                    const clonedItem = {
                        ...activeItem,
                        todo_group_id: overItem.todo_group_id,
                        parent_id: overItem.id
                    }
                    targetGroup.items.push(clonedItem)
                    return newGroups
                }

                // Top-level Todo dragged over another top-level Todo → nest as subtask
                if (!activeItem.parent_id && !overItem.parent_id && activeItem.id !== overItem.id) {
                    const newGroups = [...prev]
                    const group = newGroups.find(g => g.group.id === activeItem.todo_group_id)!
                    group.items = group.items.map(i =>
                        i.id === activeItem.id ? { ...i, parent_id: overItem.id } : i
                    )
                    return newGroups
                }

                // Cross-group move (top-level items)
                if (activeItem.todo_group_id !== overItem.todo_group_id) {
                    const newGroups = [...prev]
                    const sourceGroup = newGroups.find(g => g.group.id === activeItem.todo_group_id)!
                    const targetGroup = newGroups.find(g => g.group.id === overItem.todo_group_id)!

                    sourceGroup.items = sourceGroup.items.filter(i => i.id !== activeItem.id)
                    const clonedItem = {
                        ...activeItem,
                        todo_group_id: targetGroup.group.id,
                        parent_id: overItem.parent_id
                    }
                    const targetIndex = targetGroup.items.findIndex(i => i.id === overItem.id)
                    targetGroup.items.splice(targetIndex, 0, clonedItem)
                    return newGroups
                }

                // Same group: reorder (both are siblings)
                const newGroups = [...prev]
                const group = newGroups.find(g => g.group.id === activeItem.todo_group_id)!
                const oldIndex = group.items.findIndex(i => i.id === activeItem.id)
                const newIndex = group.items.findIndex(i => i.id === overItem.id)
                group.items.splice(oldIndex, 1)
                group.items.splice(newIndex, 0, activeItem)
                return newGroups
            }

            // Dragging over another SubTask
            if (isOverSubTask) {
                const overItem = resolveItem(overId, allItems)
                if (!overItem || activeItem.id === overItem.id) return prev

                // Prevent nesting if dragged item has children
                const draggedHasChildren = allItems.some(i => i.parent_id === activeItem.id)
                if (draggedHasChildren) return prev

                const newParentId = overItem.parent_id
                const newGroupId = overItem.todo_group_id

                // Same parent → reorder
                if (activeItem.parent_id === newParentId && activeItem.todo_group_id === newGroupId) {
                    const newGroups = [...prev]
                    const group = newGroups.find(g => g.group.id === newGroupId)!
                    const oldIndex = group.items.findIndex(i => i.id === activeItem.id)
                    const newIndex = group.items.findIndex(i => i.id === overItem.id)
                    group.items.splice(oldIndex, 1)
                    group.items.splice(newIndex, 0, activeItem)
                    return newGroups
                }

                // Different parent → reparent
                const newGroups = [...prev]
                const sourceGroup = newGroups.find(g => g.group.id === activeItem.todo_group_id)!
                const targetGroup = newGroups.find(g => g.group.id === newGroupId)!

                sourceGroup.items = sourceGroup.items.filter(i => i.id !== activeItem.id)
                const clonedItem = {
                    ...activeItem,
                    todo_group_id: newGroupId,
                    parent_id: newParentId
                }
                targetGroup.items.push(clonedItem)
                return newGroups
            }

            if (isOverColumn) {
                const targetGroupId = over.data.current?.group.id

                // SubTask dragged to column → promote to top-level Todo
                if (isActiveSubTask || activeItem.parent_id) {
                    const newGroups = [...prev]
                    const sourceGroup = newGroups.find(g => g.group.id === activeItem.todo_group_id)!
                    const targetGroup = newGroups.find(g => g.group.id === targetGroupId)!

                    sourceGroup.items = sourceGroup.items.filter(i => i.id !== activeItem.id)
                    const newOrderIndex = targetGroup.items.filter(i => i.parent_id === null).length * 10
                    const clonedItem = { ...activeItem, todo_group_id: targetGroupId, parent_id: null, order_index: newOrderIndex }
                    targetGroup.items.push(clonedItem)
                    return newGroups
                }

                // Top-level item moved to different column
                if (activeItem.todo_group_id !== targetGroupId) {
                    const newGroups = [...prev]
                    const sourceGroup = newGroups.find(g => g.group.id === activeItem.todo_group_id)!
                    const targetGroup = newGroups.find(g => g.group.id === targetGroupId)!

                    sourceGroup.items = sourceGroup.items.filter(i => i.id !== activeItem.id)
                    const clonedItem = { ...activeItem, todo_group_id: targetGroupId }
                    targetGroup.items.push(clonedItem)
                    return newGroups
                }
            }

            return prev
        })
    }

    const handleDragEnd = async (event: DragEndEvent) => {
        const { active } = event
        const activeType = active.data.current?.type

        // --- Column drag end ---
        if (activeType === 'Column') {
            setActiveGroup(null)
            try {
                const updates = groups.map((g, index) => KanbanAPI.updateGroup(g.group.id, { order_index: index }))
                await Promise.all(updates)
            } catch (e) {
                console.error('Failed to sync group order', e)
            }
            return
        }

        // --- Todo / SubTask drag end ---
        setActiveItem(null)
        const allItems = groups.map(g => g.items).flat()
        const activeItemFromState = resolveItem(active.id, allItems)

        if (activeItemFromState) {
            const group = groups.find(g => g.group.id === activeItemFromState.todo_group_id)
            if (!group) return

            // Find siblings: items with same parent_id in the same group
            const parentId = activeItemFromState.parent_id ?? null
            const siblings = group.items.filter(i => (i.parent_id ?? null) === parentId)

            // Batch update all siblings' order_index
            const updates = siblings.map((item, index) =>
                KanbanAPI.updateTodo(item.id, {
                    todo_group_id: item.todo_group_id,
                    parent_id: item.parent_id || undefined,
                    order_index: index * 10
                })
            )

            try {
                await Promise.all(updates)
            } catch (e) {
                console.error('Failed to sync todo order', e)
            }
        }
    }

    const handleAddGroup = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!groupName.trim()) return
        try {
            const newGroup = await KanbanAPI.createGroup({ name: groupName, order_index: -1 })
            setGroups(prev => [...prev, newGroup])
            setIsGroupModalOpen(false)
            setGroupName('')
        } catch (e) {
            console.error(e)
            alert('Failed to create group.')
        }
    }

    const openTodoModal = (groupId: number, todo?: TodoItem, parentId?: number) => {
        setActiveGroupId(groupId)
        setActiveParentId(parentId || null)
        if (todo && !parentId) {
            setEditingTodoId(todo.id)
            setTodoForm({
                title: todo.title,
                description: todo.description || '',
                priority: todo.priority,
                due_date: todo.due_date || ''
            })
        } else {
            setEditingTodoId(null)
            setTodoForm({ title: '', description: '', priority: 'low', due_date: '' })
        }
        setIsTodoModalOpen(true)
    }

    const handleAddTodo = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!todoForm.title?.trim() || activeGroupId === null) return
        try {
            if (editingTodoId) {
                const updatedTodo = await KanbanAPI.updateTodo(editingTodoId, {
                    title: todoForm.title,
                    description: todoForm.description || undefined,
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    priority: todoForm.priority as any,
                    due_date: todoForm.due_date || undefined
                })
                setGroups(prev =>
                    prev.map(g => ({
                        ...g,
                        items: g.items.map(item => (item.id === editingTodoId ? { ...item, ...updatedTodo } : item))
                    }))
                )
            } else {
                const group = groups.find(g => g.group.id === activeGroupId)
                const orderIndex = group ? group.items.length * 10 : 0
                const newTodo = await KanbanAPI.createTodo({
                    todo_group_id: activeGroupId,
                    parent_id: activeParentId || undefined,
                    title: todoForm.title,
                    description: todoForm.description || undefined,
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    priority: todoForm.priority as any,
                    due_date: todoForm.due_date || undefined,
                    order_index: orderIndex
                })
                setGroups(prev =>
                    prev.map(g => {
                        if (g.group.id === activeGroupId) {
                            return { ...g, items: [...g.items, newTodo] }
                        }
                        return g
                    })
                )
            }
            setIsTodoModalOpen(false)
        } catch (e) {
            console.error(e)
            alert('Failed to save todo.')
        }
    }

    const columnIds = useMemo(() => groups.map(g => `column-${g.group.id}`), [groups])

    const handleStatusChange = (id: number, newStatus: 'pending' | 'doing' | 'done') => {
        setGroups(prev =>
            prev.map(g => {
                const updatedItems = g.items.map(item => {
                    if (item.id === id) {
                        return { ...item, status: newStatus }
                    }
                    return item
                })

                // Auto-complete parent if all subtasks are done
                if (newStatus === 'done') {
                    const changedItem = updatedItems.find(i => i.id === id)
                    if (changedItem?.parent_id) {
                        const siblings = updatedItems.filter(i => i.parent_id === changedItem.parent_id)
                        const allDone = siblings.every(s => s.status === 'done')
                        if (allDone) {
                            return {
                                ...g,
                                items: updatedItems.map(i =>
                                    i.id === changedItem.parent_id ? { ...i, status: 'done' as const } : i
                                )
                            }
                        }
                    }
                }

                return { ...g, items: updatedItems }
            })
        )
    }

    const openSubTodoModal = (parent: TodoItem) => {
        setSubTodoParent(parent)
        setIsSubTodoModalOpen(true)
    }

    const handleSubTodoCreated = (newTodo: TodoItem) => {
        setGroups(prev =>
            prev.map(g => {
                if (g.group.id === newTodo.todo_group_id) {
                    return { ...g, items: [...g.items, newTodo] }
                }
                return g
            })
        )
    }

    return (
        <DndContext
            sensors={sensors}
            collisionDetection={closestCorners}
            onDragStart={handleDragStart}
            onDragOver={handleDragOver}
            onDragEnd={handleDragEnd}
        >
            <SortableContext items={columnIds} strategy={horizontalListSortingStrategy}>
                <BoardContainer>
                    {groups.map(group => (
                        <KanbanColumn
                            key={group.group.id}
                            group={group}
                            onAddTodo={(groupId, parentId) => openTodoModal(groupId, undefined, parentId)}
                            onEditTodo={todo => openTodoModal(group.group.id, todo)}
                            onAddSubTask={openSubTodoModal}
                            onStatusChange={handleStatusChange}
                            todosWithChildren={todosWithChildren}
                            onDeleteGroup={async id => {
                                try {
                                    await KanbanAPI.deleteGroup(id)
                                    setGroups(prev => prev.filter(g => g.group.id !== id))
                                    // eslint-disable-next-line @typescript-eslint/no-unused-vars
                                } catch (e) {
                                    alert('Failed to delete group')
                                }
                            }}
                            onArchiveGroup={async id => {
                                try {
                                    await KanbanAPI.archiveGroup(id)
                                    setGroups(prev => prev.filter(g => g.group.id !== id))
                                    // eslint-disable-next-line @typescript-eslint/no-unused-vars
                                } catch (e) {
                                    alert('Failed to archive group')
                                }
                            }}
                        />
                    ))}
                    <AddGroupButton onClick={() => setIsGroupModalOpen(true)}>
                        <Plus size={20} />
                        Add Group
                    </AddGroupButton>
                </BoardContainer>
            </SortableContext>

            <DragOverlay>
                {activeItem ? (
                    <div style={{ opacity: 0.85, maxWidth: 400 }}>
                        <KanbanCard item={activeItem} />
                    </div>
                ) : null}
                {activeGroup ? (
                    <DragOverlayGroup>
                        <h3>{activeGroup.name}</h3>
                    </DragOverlayGroup>
                ) : null}
            </DragOverlay>

            <Modal isOpen={isGroupModalOpen} onClose={() => setIsGroupModalOpen(false)} title="New Kanban Group">
                <form onSubmit={handleAddGroup}>
                    <FormGroup>
                        <label>Group Name</label>
                        <input
                            autoFocus
                            value={groupName}
                            onChange={e => setGroupName(e.target.value)}
                            placeholder="e.g. Backlog"
                        />
                    </FormGroup>
                    <ButtonGroup>
                        <Button type="button" onClick={() => setIsGroupModalOpen(false)}>
                            Cancel
                        </Button>
                        <Button variant="primary" type="submit">
                            Create Group
                        </Button>
                    </ButtonGroup>
                </form>
            </Modal>

            <Modal
                isOpen={isTodoModalOpen}
                onClose={() => setIsTodoModalOpen(false)}
                title={editingTodoId ? 'Edit Todo Task' : 'New Todo Task'}
            >
                <form onSubmit={handleAddTodo}>
                    <FormGroup>
                        <label>Title</label>
                        <input
                            autoFocus
                            value={todoForm.title || ''}
                            onChange={e => setTodoForm(prev => ({ ...prev, title: e.target.value }))}
                            placeholder="Task title"
                        />
                    </FormGroup>
                    <FormGroup>
                        <label>Description (Optional)</label>
                        <textarea
                            value={todoForm.description || ''}
                            onChange={e => setTodoForm(prev => ({ ...prev, description: e.target.value }))}
                            placeholder="Add more details here..."
                        />
                    </FormGroup>
                    <FormGroup>
                        <label>Due Date (Optional)</label>
                        <input
                            type="datetime-local"
                            value={todoForm.due_date || ''}
                            onChange={e => {
                                const val = e.target.value
                                if (val && isNaN(new Date(val).getTime())) {
                                    return
                                }
                                setTodoForm(prev => ({ ...prev, due_date: val }))
                            }}
                        />
                    </FormGroup>
                    <FormGroup>
                        <label>Priority</label>
                        <select
                            value={todoForm.priority || 'low'}
                            onChange={e =>
                                setTodoForm(prev => ({ ...prev, priority: e.target.value as TodoItem['priority'] }))
                            }
                        >
                            <option value="low">Low</option>
                            <option value="medium">Medium</option>
                            <option value="high">High</option>
                        </select>
                    </FormGroup>
                    <ButtonGroup>
                        {editingTodoId ? (
                            <>
                                <Button
                                    type="button"
                                    variant="danger"
                                    onClick={async () => {
                                        if (!confirm('Are you sure you want to delete this task?')) return
                                        try {
                                            await KanbanAPI.deleteTodo(editingTodoId)
                                            setGroups(prev =>
                                                prev.map(g => ({
                                                    ...g,
                                                    items: g.items.filter(i => i.id !== editingTodoId)
                                                }))
                                            )
                                            setIsTodoModalOpen(false)
                                        } catch {
                                            alert('Failed to delete task')
                                        }
                                    }}
                                >
                                    Delete
                                </Button>
                                <Button
                                    type="button"
                                    onClick={async () => {
                                        if (!confirm('Archive this task?')) return
                                        try {
                                            await KanbanAPI.archiveTodo(editingTodoId)
                                            setGroups(prev =>
                                                prev.map(g => ({
                                                    ...g,
                                                    items: g.items.filter(i => i.id !== editingTodoId)
                                                }))
                                            )
                                            setIsTodoModalOpen(false)
                                        } catch {
                                            alert('Failed to archive task')
                                        }
                                    }}
                                >
                                    Archive
                                </Button>
                            </>
                        ) : (
                            <Button type="button" onClick={() => setIsTodoModalOpen(false)}>
                                Cancel
                            </Button>
                        )}
                        <Button variant="primary" type="submit">
                            {editingTodoId ? 'Save Changes' : 'Add Task'}
                        </Button>
                    </ButtonGroup>
                </form>
            </Modal>

            <SubTodoModal
                isOpen={isSubTodoModalOpen}
                onClose={() => setIsSubTodoModalOpen(false)}
                parentItem={subTodoParent}
                onCreated={handleSubTodoCreated}
            />
        </DndContext>
    )
}
