import { FastifyInstance } from 'fastify'
import { todoService } from '../../service/todo.service'

export async function todoRoutes(fastify: FastifyInstance) {
    // ==================== Groups ====================

    fastify.get('/api/groups', async (_req, reply) => {
        try {
            const groups = todoService.listGroups()
            return { ok: true, data: groups }
        } catch (e: any) {
            return { ok: false, error: e.message }
        }
    })

    fastify.post('/api/groups', async (req, reply) => {
        try {
            const group = todoService.addGroup(req.body as any)
            return { ok: true, data: group }
        } catch (e: any) {
            return { ok: false, error: e.message }
        }
    })

    fastify.put('/api/groups/:id', async (req, reply) => {
        try {
            const { id } = req.params as { id: string }
            const updated = todoService.updateGroup(Number(id), req.body as any)
            return { ok: true, data: updated }
        } catch (e: any) {
            return { ok: false, error: e.message }
        }
    })

    fastify.delete('/api/groups/:id', async (req, reply) => {
        try {
            const { id } = req.params as { id: string }
            todoService.deleteGroup(Number(id))
            return { ok: true }
        } catch (e: any) {
            return { ok: false, error: e.message }
        }
    })

    fastify.post('/api/groups/:id/archive', async (req, reply) => {
        try {
            const { id } = req.params as { id: string }
            todoService.archiveGroup(Number(id))
            return { ok: true }
        } catch (e: any) {
            return { ok: false, error: e.message }
        }
    })

    fastify.post('/api/groups/:id/unarchive', async (req, reply) => {
        try {
            const { id } = req.params as { id: string }
            todoService.unarchiveGroup(Number(id))
            return { ok: true }
        } catch (e: any) {
            return { ok: false, error: e.message }
        }
    })

    // ==================== Todos ====================

    fastify.post('/api/todos', async (req, reply) => {
        try {
            const todo = todoService.addTodo(req.body as any)
            return { ok: true, data: todo }
        } catch (e: any) {
            return { ok: false, error: e.message }
        }
    })

    fastify.put('/api/todos/:id', async (req, reply) => {
        try {
            const { id } = req.params as { id: string }
            const updated = todoService.updateTodo(Number(id), req.body as any)
            return { ok: true, data: updated }
        } catch (e: any) {
            return { ok: false, error: e.message }
        }
    })

    fastify.delete('/api/todos/:id', async (req, reply) => {
        try {
            const { id } = req.params as { id: string }
            todoService.delTodo(Number(id))
            return { ok: true }
        } catch (e: any) {
            return { ok: false, error: e.message }
        }
    })

    fastify.post('/api/todos/:id/archive', async (req, reply) => {
        try {
            const { id } = req.params as { id: string }
            todoService.archiveTodo(Number(id))
            return { ok: true }
        } catch (e: any) {
            return { ok: false, error: e.message }
        }
    })

    fastify.post('/api/todos/:id/unarchive', async (req, reply) => {
        try {
            const { id } = req.params as { id: string }
            todoService.unarchiveTodo(Number(id))
            return { ok: true }
        } catch (e: any) {
            return { ok: false, error: e.message }
        }
    })

    // ==================== History ====================

    fastify.get('/api/todos/history', async (_req, reply) => {
        try {
            const history = todoService.listHistory()
            return { ok: true, data: history }
        } catch (e: any) {
            return { ok: false, error: e.message }
        }
    })
}