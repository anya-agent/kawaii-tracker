import { tagRepo } from '../repo/tag.repo'
import { CreateTagDTO, UpdateTagDTO, TrackerTag } from '../types'

export class TagService {
    createTag(dto: CreateTagDTO): TrackerTag {
        if (!dto.tag || !dto.tag.trim()) throw new Error('Tag name is required.')
        const existing = tagRepo.findByTag(dto.tag)
        if (existing) throw new Error(`Tag '${dto.tag}' already exists.`)
        return tagRepo.create(dto)
    }

    listTags(): TrackerTag[] {
        return tagRepo.findAllActive()
    }

    updateTag(tag: string, dto: UpdateTagDTO): void {
        const existing = tagRepo.findByTag(tag)
        if (!existing) throw new Error(`Tag '${tag}' not found.`)
        tagRepo.update(tag, dto)
    }

    deleteTag(tag: string): void {
        const existing = tagRepo.findByTag(tag)
        if (!existing) throw new Error(`Tag '${tag}' not found.`)
        tagRepo.softDelete(tag)
    }
}

export const tagService = new TagService()
