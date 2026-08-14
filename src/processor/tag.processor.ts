import { tagService } from '../service/tag.service'
import { CreateTagDTO, UpdateTagDTO } from '../types'
import { parseOptions, getRecurringType, getTarget, getWeekdays } from '../util/options'

function parseJson(str: string): any {
    return JSON.parse(str.replace(/'/g, '"'))
}

export function addTag(jsonStr: string) {
    const dto = parseJson(jsonStr) as CreateTagDTO
    const tag = tagService.createTag(dto)
    console.log(`✨ Tag '${tag.tag}' created (ID: ${tag.id}).`)
}

export function listTags() {
    const tags = tagService.listTags()
    if (tags.length === 0) {
        console.log('No active tags. Create one with --addTag!')
        return
    }
    console.log('\n🌟 Active Tags:\n')
    for (const t of tags) {
        const o = parseOptions(t.options)
        const type = getRecurringType(o)
        const target = getTarget(o)
        const wd = getWeekdays(o)
        let meta = ''
        if (type) {
            meta = `[${type} x${target}]`
        } else {
            meta = '[one-off]'
        }
        if (wd && wd.length) meta += ` weekdays=[${wd.join(',')}]`
        console.log(`- ${t.tag} ${meta} ${t.description ? `(${t.description})` : ''} (ID: ${t.id})`)
    }
    console.log('')
}

export function updateTag(jsonStr: string) {
    const parsed = parseJson(jsonStr)
    if (!parsed.tag || !parsed.update) throw new Error('"tag" and "update" are required.')
    tagService.updateTag(parsed.tag, parsed.update as UpdateTagDTO)
    console.log(`✨ Tag '${parsed.tag}' updated.`)
}

export function delTag(name: string) {
    tagService.deleteTag(name)
    console.log(`🗑️ Tag '${name}' deleted.`)
}
