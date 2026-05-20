import { FastifyInstance } from 'fastify'
import { eventService } from '../../service/event.service'
import { tagRepo } from '../../repo/tag.repo'

export async function eventRoutes(fastify: FastifyInstance) {
    // GET /api/events — List events with optional filters
    fastify.get('/api/events', async (req, reply) => {
        try {
            const q = req.query as any
            const query: any = {}
            if (q.tag) query.tag = q.tag
            if (q.range) query.range = q.range
            if (q.since) query.since = q.since
            if (q.until) query.until = q.until
            if (q.limit) query.limit = Number(q.limit)
            if (q.completed !== undefined) query.completed = q.completed === 'true'

            const events = eventService.listEvents(query)
            const enriched = events.map(e => {
                const tag = tagRepo.findById(e.tag_id)
                return { ...e, tag_name: tag?.tag || 'unknown' }
            })
            return { ok: true, data: enriched }
        } catch (e: any) {
            return { ok: false, error: e.message }
        }
    })

    // POST /api/events — Check in (create event)
    fastify.post('/api/events', async (req, reply) => {
        try {
            const event = eventService.addEvent(req.body as any)
            return { ok: true, data: event }
        } catch (e: any) {
            return { ok: false, error: e.message }
        }
    })

    // DELETE /api/events/:id — Soft delete event
    fastify.delete('/api/events/:id', async (req, reply) => {
        try {
            const { id } = req.params as { id: string }
            eventService.deleteEvents([Number(id)])
            return { ok: true }
        } catch (e: any) {
            return { ok: false, error: e.message }
        }
    })
}