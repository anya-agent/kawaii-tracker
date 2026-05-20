import { FastifyInstance } from 'fastify'
import { tagService } from '../../service/tag.service'

export async function tagRoutes(fastify: FastifyInstance) {
    // GET /api/tags — List all tags
    fastify.get('/api/tags', async (_req, reply) => {
        try {
            const tags = tagService.listTags()
            return { ok: true, data: tags }
        } catch (e: any) {
            return { ok: false, error: e.message }
        }
    })

    // POST /api/tags — Create a new tag
    fastify.post('/api/tags', async (req, reply) => {
        try {
            const tag = tagService.createTag(req.body as any)
            return { ok: true, data: tag }
        } catch (e: any) {
            return { ok: false, error: e.message }
        }
    })

    // PUT /api/tags/:name — Update a tag
    fastify.put('/api/tags/:name', async (req, reply) => {
        try {
            const { name } = req.params as { name: string }
            tagService.updateTag(name, req.body as any)
            return { ok: true }
        } catch (e: any) {
            return { ok: false, error: e.message }
        }
    })

    // DELETE /api/tags/:name — Soft delete a tag
    fastify.delete('/api/tags/:name', async (req, reply) => {
        try {
            const { name } = req.params as { name: string }
            tagService.deleteTag(name)
            return { ok: true }
        } catch (e: any) {
            return { ok: false, error: e.message }
        }
    })
}