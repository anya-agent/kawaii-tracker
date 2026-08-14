# Kawaii Tracker v2

企业级分层架构的**习惯打卡 + 待办** CLI 工具。

## 特性

- **Habit（习惯打卡）**：`daily` / `weekly` / `monthly` 循环，支持 `weekdays`（如周一三五吃药）与 `repeat.target`（如每周背 7 天单词）
- **Todo（待办）**：分组（项目）+ 待办项，支持优先级 / 状态 / 父子层级
- **Query Engine**：统一查询层，默认卡「当前周期」，`type=recurring` 只看循环任务
- **状态机**：`active → done / overdue`，周期未达标自动归档（仅 Habit，Todo 不归档）
- **跨 runtime**：db 适配层同时支持 `better-sqlite3`（Node）与 `bun:sqlite`（Bun）

## 架构

```
src/
├── cli.ts            # 交付层（commander）
├── processor/        # 控制器层（CLI → DTO → service）
├── service/          # 业务层（状态机、streak、cron）
├── query/            # Query Engine（统一查询）
├── repo/             # 数据访问层（唯一碰 SQL）
├── util/             # db 适配层 / time / options
└── types.ts          # 实体 + DTO
```

契约单一真相源见 [`CONTRACTS.md`](./CONTRACTS.md)。

## 快速开始

```bash
bun install
cp .env.example .env   # 可选：自定义 REFRESH_TIME / DB_PATH
```

## 命令

```bash
# 习惯
bun src/cli.ts --addTag '{"tag":"medication","option":{"recurring":{"type":"daily","weekdays":[1,3,5]},"repeat":{"target":1}}}'
bun src/cli.ts --addTag '{"tag":"vocabulary","option":{"recurring":{"type":"weekly"},"repeat":{"target":7}}}'
bun src/cli.ts --cron-job                     # 生成/收尾周期
bun src/cli.ts --addEvent '{"tag":"medication","mood":"😀"}'
bun src/cli.ts --listEvent '{"query":{"type":"recurring"}}'
bun src/cli.ts --statistic

# 待办
bun src/cli.ts --addGroup '{"name":"Passport"}'
bun src/cli.ts --addTodo '{"todo_group_id":1,"title":"impl webauthn","priority":"high"}'
bun src/cli.ts --listGroups
```

## 测试

```bash
bun test          # Bun runtime（bun:sqlite）
npx vitest run    # Node runtime（better-sqlite3）
```

## License

ISC
