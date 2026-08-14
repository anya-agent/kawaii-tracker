import { Command } from 'commander'
import { addTag, listTags, updateTag, delTag } from './processor/tag.processor'
import { addEvent, listEvents, updateEvent, delEvent } from './processor/event.processor'
import {
    addGroup,
    listGroups,
    updateGroup,
    delGroup,
    addTodo,
    listTodos,
    updateTodo,
    delTodo,
} from './processor/todo.processor'
import { statistic } from './processor/statistic.processor'
import { eventService } from './service/event.service'

const program = new Command()

program.name('kawaii-tracker').description('Habit & Todo tracker CLI').version('2.0.0')

// Tags
program
    .option('--addTag <json>', 'Create a habit tag')
    .option('--listTag', 'List active tags')
    .option('--updateTag <json>', 'Update a tag')
    .option('--delTag <name>', 'Soft-delete a tag')

// Events
program
    .option('--addEvent <json>', 'Check in to a habit')
    .option('--listEvent [json]', 'List events (optional query JSON)')
    .option('--updateEvent <json>', 'Update an event')
    .option('--delEvent <json>', 'Soft-delete event(s)')

// Todo groups
program
    .option('--addGroup <json>', 'Create a todo group')
    .option('--listGroups', 'List groups and their todos')
    .option('--updateGroup <json>', 'Update a group')
    .option('--delGroup <id>', 'Soft-delete a group')

// Todo items
program
    .option('--addTodo <json>', 'Create a todo')
    .option('--listTodo [json]', 'List todos (optional query JSON)')
    .option('--updateTodo <json>', 'Update a todo')
    .option('--delTodo <id>', 'Soft-delete a todo')

// Statistics & system
program.option('--statistic [json]', 'Show habit statistics').option('--cron-job', 'Run daily cycle maintenance')

program.parse(process.argv)

const options = program.opts()

function run(fn: () => void) {
    try {
        fn()
    } catch (e: any) {
        console.error(`❌ ${e.message}`)
        process.exit(1)
    }
}

if (options.addTag) run(() => addTag(options.addTag))
else if (options.listTag) run(listTags)
else if (options.updateTag) run(() => updateTag(options.updateTag))
else if (options.delTag) run(() => delTag(options.delTag))
else if (options.addEvent) run(() => addEvent(options.addEvent))
else if (options.listEvent !== undefined)
    typeof options.listEvent === 'string' ? run(() => listEvents(options.listEvent)) : run(() => listEvents())
else if (options.updateEvent) run(() => updateEvent(options.updateEvent))
else if (options.delEvent) run(() => delEvent(options.delEvent))
else if (options.addGroup) run(() => addGroup(options.addGroup))
else if (options.listGroups) run(listGroups)
else if (options.updateGroup) run(() => updateGroup(options.updateGroup))
else if (options.delGroup) run(() => delGroup(Number(options.delGroup)))
else if (options.addTodo) run(() => addTodo(options.addTodo))
else if (options.listTodo !== undefined)
    typeof options.listTodo === 'string' ? run(() => listTodos(options.listTodo)) : run(() => listTodos())
else if (options.updateTodo) run(() => updateTodo(options.updateTodo))
else if (options.delTodo) run(() => delTodo(Number(options.delTodo)))
else if (options.statistic !== undefined)
    typeof options.statistic === 'string' ? run(() => statistic(options.statistic)) : run(() => statistic())
else if (options.cronJob) run(() => { eventService.cronDaily(); console.log('✅ cron-job complete.') })
else program.help()
