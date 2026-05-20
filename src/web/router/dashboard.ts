import { FastifyInstance } from 'fastify'
import { statisticService } from '../../service/statistic.service'
import { tagService } from '../../service/tag.service'
import { eventService } from '../../service/event.service'

export async function dashboardRoutes(fastify: FastifyInstance) {
    // GET /api/dashboard — Combined dashboard data
    fastify.get('/api/dashboard', async (_req, reply) => {
        try {
            const tags = tagService.listTags()

            const dashboard = tags.map(tag => {
                const stats = statisticService.getStatistics({ tag: tag.tag })
                const stat = stats[0]

                const tagOpts = JSON.parse(tag.options || '{}')
                const recurringType = tagOpts.recurring?.type || null
                const target = tagOpts.repeat?.target || 1

                let events: any[] = []
                if (recurringType === 'weekly') {
                    events = eventService.listEvents({ tag: tag.tag, range: 'this_week' })
                } else if (recurringType === 'monthly') {
                    events = eventService.listEvents({ tag: tag.tag, range: 'this_month' })
                } else {
                    events = eventService.listEvents({ tag: tag.tag, range: 'today' })
                }

                const actualCompleted = recurringType
                    ? events.filter((e: any) => e.parent_id !== null && e.completed_at !== null).length
                    : events.filter((e: any) => e.completed_at !== null).length

                return {
                    tag: tag.tag,
                    description: tag.description,
                    type: recurringType || 'one-off',
                    target,
                    period_completed: actualCompleted,
                    period_progress: `${actualCompleted}/${target}`,
                    period_done: stat && events.some((e: any) => e.parent_id === null && e.completed_at !== null),
                    daily_streak: stat?.daily_streak || 0,
                    weekly_streak: stat?.weekly_streak || 0,
                    monthly_streak: stat?.monthly_streak || 0,
                    longest_daily_streak: stat?.longest_daily_streak || 0,
                    total_days: stat?.total_checkin_days || 0
                }
            })

            return { ok: true, data: dashboard }
        } catch (e: any) {
            return { ok: false, error: e.message }
        }
    })

    // GET /api/statistics — Raw statistics
    fastify.get('/api/statistics', async (req, reply) => {
        try {
            const q = req.query as any
            const query: any = {}
            if (q.tag) query.tag = q.tag
            if (q.since) query.since = q.since
            if (q.until) query.until = q.until

            const stats = statisticService.getStatistics(Object.keys(query).length ? query : undefined)
            return { ok: true, data: stats }
        } catch (e: any) {
            return { ok: false, error: e.message }
        }
    })

    // POST /api/cron/daily — System cron trigger
    fastify.post('/api/cron/daily', async (_req, reply) => {
        try {
            eventService.cronDaily()
            return { ok: true }
        } catch (e: any) {
            return { ok: false, error: e.message }
        }
    })
}