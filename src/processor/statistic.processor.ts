import { statisticService } from '../service/statistic.service'
import { QueryDTO } from '../types'

function parseJson(str: string): any {
    return JSON.parse(str.replace(/'/g, '"'))
}

export function statistic(jsonStr?: string) {
    const query: QueryDTO = jsonStr ? (parseJson(jsonStr).query ?? {}) : {}
    const stats = statisticService.getStatistics(query)
    if (stats.length === 0) {
        console.log('No statistics available.')
        return
    }
    console.log('\n📊 Statistics:\n')
    for (const s of stats) {
        const type = s.recurring_type ?? 'one-off'
        console.log(`Tag: ${s.tag} [${type}]`)
        console.log(`  Completed cycles: ${s.total_completed_cycles}`)
        console.log(`  Daily streak:   ${s.current_daily_streak} (longest ${s.longest_daily_streak})`)
        if (s.recurring_type === 'weekly' || s.recurring_type === 'monthly') {
            console.log(`  Weekly streak:  ${s.current_weekly_streak} (longest ${s.longest_weekly_streak})`)
        }
        if (s.recurring_type === 'monthly') {
            console.log(`  Monthly streak: ${s.current_monthly_streak} (longest ${s.longest_monthly_streak})`)
        }
        console.log('')
    }
}
