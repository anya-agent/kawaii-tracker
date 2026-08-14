import { eventService } from '../service/event.service'
import { CreateEventDTO, UpdateEventDTO, QueryDTO } from '../types'

function parseJson(str: string): any {
    return JSON.parse(str.replace(/'/g, '"'))
}

export function addEvent(jsonStr: string) {
    const dto = parseJson(jsonStr) as CreateEventDTO
    const ev = eventService.addEvent(dto)
    console.log(`✅ Event for '${dto.tag}' added (ID: ${ev.id}).`)
}

export function listEvents(jsonStr?: string) {
    const query: QueryDTO = jsonStr ? (parseJson(jsonStr).query ?? {}) : {}
    const events = eventService.listEvents(query)
    if (events.length === 0) {
        console.log('No events found.')
        return
    }
    console.log(`\n📅 Events (${events.length}):\n`)
    for (const e of events) {
        const mark = e.status === 'done' ? '✅' : e.status === 'overdue' ? '⛔' : '⏳'
        const kind = e.recurring_mark ? '[cycle]' : e.parent_id ? '[sub]' : ''
        console.log(
            `- #${e.id} ${mark} [${e.tag_name}] ${kind} | ${e.details || '-'} | mood:${e.mood || '-'} | ${e.created_at}`
        )
    }
    console.log('')
}

export function updateEvent(jsonStr: string) {
    const parsed = parseJson(jsonStr)
    if (!parsed.eventId || !parsed.update) throw new Error('"eventId" and "update" are required.')
    eventService.updateEvent(parsed.eventId, parsed.update as UpdateEventDTO)
    console.log(`✨ Event #${parsed.eventId} updated.`)
}

export function delEvent(jsonStr: string) {
    const parsed = parseJson(jsonStr)
    const ids: number[] = []
    if (parsed.eventId) ids.push(parsed.eventId)
    if (Array.isArray(parsed.eventIds)) ids.push(...parsed.eventIds)
    if (ids.length === 0) throw new Error('"eventId" or "eventIds" required.')
    eventService.deleteEvents(ids)
    console.log(`🗑️ Deleted events: ${ids.join(', ')}`)
}
