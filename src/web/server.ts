import Fastify from 'fastify'
import cors from '@fastify/cors'
import fastifyStatic from '@fastify/static'
import fastifyCookie from '@fastify/cookie'
import crypto from 'crypto'
import path from 'path'
import { tagRoutes } from './router/tag'
import { eventRoutes } from './router/event'
import { todoRoutes } from './router/todo'
import { dashboardRoutes } from './router/dashboard'

const app = Fastify({ logger: false })
const PORT = Number(process.env.WEB_PORT) || 18791
const AUTH_TOKEN = process.env.WEB_TOKEN || 'e6fe5bd0c1443495071684f73cafb8b05a8405aa9ac9def9ee60fff3852c62e7'
const COOKIE_NAME = 'kt_session'
const COOKIE_MAX_AGE = 30 * 24 * 60 * 60 // 30 days

/** Timing-safe token comparison */
function verifyToken(input: string): boolean {
    const inputBuf = Buffer.from(input, 'utf-8')
    const expectedBuf = Buffer.from(AUTH_TOKEN, 'utf-8')
    if (inputBuf.length !== expectedBuf.length) return false
    return crypto.timingSafeEqual(inputBuf, expectedBuf)
}

async function main() {
    await app.register(cors)
    await app.register(fastifyCookie, {
        secret: AUTH_TOKEN.slice(0, 32) // for signed cookies if needed
    })

    // ==================== Auth Middleware ====================
    app.addHook('onRequest', async (req, reply) => {
        const url = req.url
        if (url === '/login.html' || url === '/api/login' || url === '/api/logout') {
            return
        }

        const token = req.cookies?.[COOKIE_NAME]
        if (!token || !verifyToken(token)) {
            if (url.startsWith('/api/')) {
                reply.code(401).send({ ok: false, error: 'Unauthorized' })
            } else {
                reply.redirect('/login.html')
            }
            return
        }
    })

    // ==================== Auth Routes ====================
    app.post('/api/login', async (req, reply) => {
        const { token } = req.body as { token?: string }
        if (!token || !verifyToken(token)) {
            return reply.code(401).send({ ok: false, error: 'Invalid token' })
        }

        reply.setCookie(COOKIE_NAME, token, {
            path: '/',
            httpOnly: true,
            sameSite: 'lax',
            maxAge: COOKIE_MAX_AGE
        })
        return { ok: true }
    })

    app.post('/api/logout', async (_req, reply) => {
        reply.clearCookie(COOKIE_NAME, { path: '/' })
        return { ok: true }
    })

    // ==================== Static Files ====================
    await app.register(fastifyStatic, {
        root: path.join(__dirname, '../../view/dist'),
        prefix: '/'
    })

    // ==================== API Routes ====================
    await app.register(tagRoutes)
    await app.register(eventRoutes)
    await app.register(todoRoutes)
    await app.register(dashboardRoutes)

    // ==================== Start ====================
    app.listen({ port: PORT, host: '0.0.0.0' }, err => {
        if (err) {
            console.error('❌ Failed to start:', err.message)
            process.exit(1)
        }
        console.log(`🐾 Kawaii Tracker Web Panel running at http://localhost:${PORT}`)
    })
}

main().catch(err => {
    console.error('❌ Startup failed:', err.message)
    process.exit(1)
})