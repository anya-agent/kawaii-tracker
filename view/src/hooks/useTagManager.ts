import { useState, useEffect, useCallback } from 'react'
import { TrackerAPI } from '../shared/api'
import type { TrackerTag } from '../shared/api/schema'

export function useTagManager() {
    const [tags, setTags] = useState<TrackerTag[]>([])
    const [loading, setLoading] = useState(true)

    const loadTags = useCallback(async () => {
        try {
            setLoading(true)
            const data = await TrackerAPI.getTags()
            setTags(data)
        } catch (e) {
            console.error(e)
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => {
        void loadTags()
    }, [loadTags])

    const createTag = async (data: {
        tag: string
        description?: string
        option?: {
            recurring?: { type?: 'daily' | 'weekly' | 'monthly' | null }
            repeat?: { target?: number }
        }
    }) => {
        await TrackerAPI.createTag(data)
        await loadTags()
    }

    const deleteTag = async (name: string) => {
        await TrackerAPI.deleteTag(name)
        await loadTags()
    }

    return {
        tags,
        loading,
        refresh: loadTags,
        createTag,
        deleteTag
    }
}
