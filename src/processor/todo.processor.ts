import { todoService } from '../service/todo.service'
import { CreateTodoGroupDTO, UpdateTodoGroupDTO, CreateTodoItemDTO, UpdateTodoItemDTO, QueryDTO } from '../types'

function parseJson(str: string): any {
    return JSON.parse(str.replace(/'/g, '"'))
}

export function addGroup(jsonStr: string) {
    const dto = parseJson(jsonStr) as CreateTodoGroupDTO
    const g = todoService.addGroup(dto)
    console.log(`✨ Group '${g.name}' created (ID: ${g.id}).`)
}

export function listGroups() {
    const groups = todoService.listGroups()
    for (const g of groups) {
        console.log(`\n📁 ${g.name} (ID: ${g.id})\n`)
        const todos = todoService.listTodos({ group: g.name })
        if (todos.length === 0) {
            console.log('  (empty)')
            continue
        }
        for (const t of todos) {
            const status = { pending: '⏳', doing: '🔵', done: '✅' }[t.status] ?? t.status
            console.log(`  ${status} #${t.id} [${t.priority}] ${t.title} ${t.due_date ? `due:${t.due_date}` : ''}`)
        }
    }
    console.log('')
}

export function updateGroup(jsonStr: string) {
    const parsed = parseJson(jsonStr)
    if (!parsed.groupId || !parsed.update) throw new Error('"groupId" and "update" are required.')
    todoService.updateGroup(parsed.groupId, parsed.update as UpdateTodoGroupDTO)
    console.log(`✨ Group #${parsed.groupId} updated.`)
}

export function delGroup(id: number) {
    todoService.deleteGroup(id)
    console.log(`🗑️ Group #${id} deleted.`)
}

export function addTodo(jsonStr: string) {
    const dto = parseJson(jsonStr) as CreateTodoItemDTO
    const t = todoService.addTodo(dto)
    console.log(`✅ Todo '${t.title}' created (ID: ${t.id}).`)
}

export function listTodos(jsonStr?: string) {
    const query: QueryDTO = jsonStr ? (parseJson(jsonStr).query ?? {}) : {}
    const todos = todoService.listTodos(query)
    if (todos.length === 0) {
        console.log('No todos found.')
        return
    }
    console.log(`\n📋 Todos (${todos.length}):\n`)
    for (const t of todos) {
        const status = { pending: '⏳', doing: '🔵', done: '✅' }[t.status] ?? t.status
        console.log(
            `- #${t.id} ${status} [${t.group_name}] [${t.priority}] ${t.title} ${t.due_date ? `due:${t.due_date}` : ''}`
        )
    }
    console.log('')
}

export function updateTodo(jsonStr: string) {
    const parsed = parseJson(jsonStr)
    if (!parsed.id || !parsed.update) throw new Error('"id" and "update" are required.')
    todoService.updateTodo(parsed.id, parsed.update as UpdateTodoItemDTO)
    console.log(`✨ Todo #${parsed.id} updated.`)
}

export function delTodo(id: number) {
    todoService.deleteTodo(id)
    console.log(`🗑️ Todo #${id} deleted.`)
}
