import { todoGroupRepo } from '../repo/todo_group.repo'
import { todoRepo } from '../repo/todo.repo'
import {
    CreateTodoGroupDTO,
    UpdateTodoGroupDTO,
    CreateTodoItemDTO,
    UpdateTodoItemDTO,
    QueryDTO,
} from '../types'
import { resolveTodoFilters } from '../query/query-engine'

export class TodoService {
    addGroup(dto: CreateTodoGroupDTO) {
        if (!dto.name || !dto.name.trim()) throw new Error('Group name is required.')
        if (todoGroupRepo.findByName(dto.name)) throw new Error(`Group '${dto.name}' already exists.`)
        return todoGroupRepo.create(dto)
    }

    listGroups() {
        return todoGroupRepo.findAllActive()
    }

    updateGroup(id: number, dto: UpdateTodoGroupDTO) {
        if (!todoGroupRepo.findById(id)) throw new Error(`Group ${id} not found.`)
        todoGroupRepo.update(id, dto)
    }

    deleteGroup(id: number) {
        if (!todoGroupRepo.findById(id)) throw new Error(`Group ${id} not found.`)
        todoGroupRepo.softDelete(id)
    }

    addTodo(dto: CreateTodoItemDTO) {
        if (!dto.title || !dto.title.trim()) throw new Error('Todo title is required.')
        if (!todoGroupRepo.findById(dto.todo_group_id)) {
            throw new Error(`Group ${dto.todo_group_id} not found.`)
        }
        return todoRepo.create(dto)
    }

    listTodos(query: QueryDTO) {
        const filters = resolveTodoFilters(query)
        return todoRepo.find(filters)
    }

    updateTodo(id: number, dto: UpdateTodoItemDTO) {
        if (!todoRepo.findById(id)) throw new Error(`Todo ${id} not found.`)
        todoRepo.update(id, dto)
    }

    deleteTodo(id: number) {
        if (!todoRepo.findById(id)) throw new Error(`Todo ${id} not found.`)
        todoRepo.softDelete(id)
    }
}

export const todoService = new TodoService()
