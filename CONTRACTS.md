# Kawaii Tracker — Contracts v2 (Single Source of Truth)

> 本文件是 `kawaii-tracker` 的**唯一契约真相源**，同时约束 CLI 与（未来）REST API。
> 所有代码（repo / service / processor / query-engine）必须与本文件保持一致。
> 本版为 v2：在 v1 架构与领域模型之上，补全状态机、收敛语义、引入 Query Engine 与 weekdays 规则。

---

## 0. 设计原则

1. **严格分层**：CLI 只是「交付层」（Controller），负责把 argv/JSON 解析成 DTO，再交给 Service 层；Service 层用 Query Engine + Repo 完成业务与持久化。禁止在 CLI/Processor 里直接操作 SQL。
2. **单一真相源**：本文件定义的模型、字段、命令、语义，就是「什么是对的」的唯一标准。
3. **业务日（Business Day）**：一切「今天/昨天/本周/本月」的计算都以 `REFRESH_TIME`（默认 `04:00`）为日切点。凌晨 04:00 前属于上一个业务日。
4. **软删除（Soft Delete）**：任何 `DELETE` 都不真正物理删除，只写 `deleted_at`；查询默认过滤 `deleted_at IS NOT NULL`。
5. **职责分离**：Tracker 只管「数据记录 + 查询」；「提醒 / 调度 / 到点触发」不属于 Tracker，交给外层（heartbeat / cron）负责。

---

## 1. 领域模型

Tracker 由**两个正交的领域**组成，互不混用：

### 1.1 Habit（习惯打卡）
- 表达「周期性要做的事」：吃药、背单词、刷课、健身、写代码……
- 核心概念：**Tag**（定义习惯规则）+ **Event**（具体打卡记录）。

### 1.2 Todo（待办）
- 表达「一次性要完成的事」：还信用卡、发布某个版本……
- 核心概念：**Group**（项目/分组）+ **Item**（具体待办，可父子层级）。

> 关键边界：**Overdue 归档只作用于 Habit，绝不作用于 Todo。**
> Todo 的 `due_date` 过期只影响「查询/展示」（如 heartbeat 提醒），不自动归档、不改状态。

---

## 2. 数据库 Schema

### 2.1 `tracker_tags`

| 字段 | 类型 | 说明 |
| :--- | :--- | :--- |
| `id` | INTEGER PK AUTOINCREMENT | |
| `tag` | TEXT UNIQUE NOT NULL | 习惯名，如 `medication` / `vocabulary` / `course` |
| `description` | TEXT | 描述，可空 |
| `options` | TEXT NOT NULL | JSON 字符串，见 §3 |
| `created_at` | TEXT NOT NULL | ISO 8601 |
| `updated_at` | TEXT NOT NULL | ISO 8601 |
| `deleted_at` | TEXT | 软删除时间，可空 |

### 2.2 `tracker_events`

| 字段 | 类型 | 说明 |
| :--- | :--- | :--- |
| `id` | INTEGER PK AUTOINCREMENT | |
| `tag_id` | INTEGER NOT NULL → `tracker_tags.id` | |
| `parent_id` | INTEGER → `tracker_events.id` | 子事件指向周期主事件；主事件为 NULL |
| `details` | TEXT | 打卡备注 |
| `mood` | TEXT | 心情/标记 |
| `completed_at` | TEXT | 完成时间 ISO，可空 |
| `recurring_mark` | INTEGER NOT NULL DEFAULT 0 | `1` = 周期主事件(placeholder)，`0` = 普通/子事件 |
| `status` | TEXT NOT NULL DEFAULT 'active' | 见 §4 状态机：`active` / `done` / `overdue` |
| `created_at` | TEXT NOT NULL | ISO 8601 |
| `updated_at` | TEXT NOT NULL | ISO 8601 |
| `deleted_at` | TEXT | 软删除，可空 |

### 2.3 `todo_groups`

| 字段 | 类型 | 说明 |
| :--- | :--- | :--- |
| `id` | INTEGER PK AUTOINCREMENT | |
| `name` | TEXT NOT NULL | 项目/分组名，如 `Passport` / `Study` |
| `order_index` | INTEGER NOT NULL DEFAULT -1 | 排序 |
| `created_at` | TEXT NOT NULL | |
| `updated_at` | TEXT NOT NULL | |
| `deleted_at` | TEXT | 软删除，可空 |
| `archived_at` | TEXT | 归档（Todo 专属，与 Habit overdue 无关），可空 |

### 2.4 `todo_items`

| 字段 | 类型 | 说明 |
| :--- | :--- | :--- |
| `id` | INTEGER PK AUTOINCREMENT | |
| `todo_group_id` | INTEGER NOT NULL → `todo_groups.id` | |
| `parent_id` | INTEGER → `todo_items.id` | 子任务指向父任务，可空 |
| `title` | TEXT NOT NULL | |
| `description` | TEXT | 可空 |
| `due_date` | TEXT | 截止日 ISO，可空 |
| `priority` | TEXT NOT NULL DEFAULT 'medium' | `low` / `medium` / `high` |
| `status` | TEXT NOT NULL DEFAULT 'pending' | `pending` / `doing` / `done` |
| `order_index` | INTEGER NOT NULL DEFAULT 0 | |
| `created_at` | TEXT NOT NULL | |
| `updated_at` | TEXT NOT NULL | |
| `deleted_at` | TEXT | 软删除，可空 |
| `archived_at` | TEXT | 手动归档，可空 |

---

## 3. Tag `options` JSON 结构

`tracker_tags.options` 是一个 JSON 字符串，反序列化后的结构：

```json
{
  "recurring": {
    "type": "daily" | "weekly" | "monthly" | null,
    "weekdays": [1, 3, 5]
  },
  "repeat": {
    "target": 1
  }
}
```

### 3.1 `recurring.type` —— 周期粒度

| 值 | 含义 |
| :--- | :--- |
| `daily` | 每个业务日一个周期 |
| `weekly` | 每个业务周（周一起）一个周期 |
| `monthly` | 每个自然月一个周期 |
| `null` / 缺省 | 非循环（一次性） |

### 3.2 `recurring.weekdays` —— 天级下「哪几天生效」

- **仅当 `recurring.type === 'daily'` 时生效**；其他类型忽略。
- 值为整数数组，`1=周一 … 7=周日`，如 `[1,3,5]` 表示周一/三/五。
- 语义：**仅在指定星期几「生成该打卡日」**；非指定日期不生成 placeholder、不判定 overdue、不参与 streak。
- 缺省 / 空数组 → 每天生效（原 `daily` 行为）。
- 典型用途：`{type:'daily', weekdays:[1,3,5]}` = 每周一三五吃药。

### 3.3 `repeat.target` —— 周期内目标次数

- 独立于 `recurring`（**不并入**，以保留「单事件重复」的扩展空间）。
- 含义：本周期内需要完成多少次，才算「达标」（`status → done`）。
- `target = 1`（默认）：打一次卡即达标（吃药场景）。

### 3.4 规则组合示例

| 场景 | options |
| :--- | :--- |
| 每天吃药 | `{recurring:{type:'daily'}, repeat:{target:1}}` |
| 周一周三周五吃药 | `{recurring:{type:'daily', weekdays:[1,3,5]}, repeat:{target:1}}` |
| 每周背 N 天单词 | `{recurring:{type:'weekly'}, repeat:{target:7}}` |
| 每周刷 3 节课 | `{recurring:{type:'weekly'}, repeat:{target:3}}` |
| 每月读书 2 本 | `{recurring:{type:'monthly'}, repeat:{target:2}}` |
| 一次性事件 | `{recurring:null, repeat:{target:1}}` |

---

## 4. Habit 状态机（核心）

### 4.1 主事件（placeholder，`recurring_mark = 1`）

- 每个「生效周期」开始时，由 `cron-job` 生成一个主事件：
  - `daily`：每个业务日开始时（若该日属于 `weekdays` 则生成）。
  - `weekly`：每个业务周开始时（周一 `REFRESH_TIME`）。
  - `monthly`：每月 1 日 `REFRESH_TIME`。
- 主事件 `completed_at = NULL`、`status = 'active'`，表示「本周期已启动、尚未达标」。

### 4.2 打卡（`addEvent`）

每次对某 tag 打卡：
1. 找到当前周期的**未达标主事件**（`recurring_mark=1 AND status='active'`）。
2. 若 `repeat.target === 1`：直接把主事件标 `completed_at=now`、`status='done'`，写入 details/mood。
3. 若 `repeat.target > 1`：在主事件下新增**子事件**（`parent_id=主事件id`，`completed_at=now`）；子事件数量达到 `target` 时，主事件标 `completed_at`、`status='done'`。
4. 若当前周期不存在主事件（例如 cycle 已结束、或一次性 tag）：直接生成一条独立完成事件（`recurring_mark=0`）。

### 4.3 周期结束（`cron-job` 的边界判断）

`cron-job` 在生成**新周期主事件之前**，必须先「收尾」上一周期：

- 对每个循环 tag，扫描是否存在**过期但仍 `active` 的主事件**（即：其所属周期已结束，但 `completed_at IS NULL`）。
- 若存在 → 将该主事件 `status = 'overdue'`（**未完成/过期归档**）。
  - **仅作用于 Habit**，与 Todo 无关。
  - `overdue` 会导致 streak 在该周期中断。
- 然后才为新周期生成新的 active 主事件。

### 4.4 Habit 事件状态枚举

| 状态 | 含义 | 说明 |
| :--- | :--- | :--- |
| `active` | 进行中 | 主事件 placeholder，未达标 |
| `done` | 已达标 | `completed_at` 已填 |
| `overdue` | 过期未达标 | 周期结束仍未完成，已归档 |

> `done` / `overdue` 由系统自动流转，用户不直接设置。

---

## 5. Query Engine（统一查询层）

所有「查询类」命令（listEvent / listTodo / statistic / dashboard）统一走 Query Engine。

### 5.1 统一 Query DTO

```ts
interface QueryDTO {
    tag?: string            // 按 tag 名过滤（Habit）
    group?: string          // 按 group 名过滤（Todo）
    range?: string          // 'today'|'yesterday'|'this_week'|'this_month'|'all'
    since?: string          // 相对 '3m'|'12h'|'30d'|'3M' 或绝对 'YYYY-MM-DD'
    until?: string          // 同上
    completed?: boolean     // Habit：是否已达标
    status?: string         // Todo：pending/doing/done；Habit：active/done/overdue
    priority?: string       // Todo：low/medium/high
    limit?: number          // 分页
}
```

### 5.2 `range` 语义（业务日偏移）

| range | 窗口 |
| :--- | :--- |
| `today` / `session` / `cycle` | 当前业务日 04:00 起至今 |
| `yesterday` | 上一业务日 |
| `this_week` | 本周一 04:00 起 |
| `this_month` | 本月 1 日 04:00 起 |
| `all` / 缺省 | 不设时间边界 |

### 5.3 Query Engine 职责

1. 解析 `range` → 时间窗口（`since`/`until`）。
2. 解析 `since`/`until` 相对/绝对时间。
3. 将 tag 名 / group 名解析为 id。
4. 输出标准化的「过滤条件」给 repo 层，**repo 层不再各自拼装 SQL 片段**。

---

## 6. Streak（连续打卡）算法

> streak 只针对 Habit，且只统计「**周期是否达标**」，而非「有几天有打卡记录」。

### 6.1 通用规则

- 只统计 `status = 'done'` 的主事件（`recurring_mark=1 AND parent_id IS NULL`）。
- 按「周期」去重：同一周期内多次打卡**只算一次达标**。
- `overdue` 的周期 = 未达标 → 打断 continuity。

### 6.2 级联 streak（按 `recurring.type`）

| type | 当前 streak 展示 |
| :--- | :--- |
| `daily` | 日 streak（连续多少天达标） |
| `weekly` | 周 streak（连续多少周达标） |
| `monthly` | 月 streak + 周 streak |

### 6.3 修正 v1 的 bug

v1 用「完成日期去重」近似周期，导致 weekly 一周打卡多次被当成多天。v2 **必须**基于周期主事件的 `status` 判定，而非日期。

---

## 7. CLI 命令契约

通用执行：`npx tsx src/cli.ts <command> [jsonArgs]`

### 7.1 Tag（习惯管理）

| 命令 | 参数 | 说明 |
| :--- | :--- | :--- |
| `--addTag` | `{"tag","description?","option?"}` | 新建习惯 |
| `--listTag` | 无 | 列出所有活跃习惯 |
| `--updateTag` | `{"tag","update":{...}}` | 更新 |
| `--delTag` | `"tagName"` | 软删除 |

### 7.2 Event（打卡)

| 命令 | 参数 | 说明 |
| :--- | :--- | :--- |
| `--addEvent` | `{"tag","details?","mood?"}` | 打卡 |
| `--listEvent` | `{"query":{...}}` | 查询打卡记录 |
| `--updateEvent` | `{"eventId","update":{...}}` | 更新 |
| `--delEvent` | `{"eventId"}` 或 `{"eventIds":[...]}` | 软删除 |

### 7.3 Todo

| 命令 | 参数 | 说明 |
| :--- | :--- | :--- |
| `--addGroup` | `{"name","order_index?"}` | 新建分组 |
| `--listGroups` | 无 | 列出分组及任务 |
| `--updateGroup` | `{"groupId","update":{...}}` | 更新分组 |
| `--delGroup` | `"groupId"` | 软删除分组 |
| `--addTodo` | `{"todo_group_id","parent_id?","title","description?","due_date?","priority?","status?","order_index?"}` | 新建待办 |
| `--listTodo` | `{"query":{...}}` | 查询待办 |
| `--updateTodo` | `{"id","update":{...}}` | 更新待办 |
| `--delTodo` | `"id"` | 软删除待办 |

### 7.4 Statistic & System

| 命令 | 参数 | 说明 |
| :--- | :--- | :--- |
| `--statistic` | `{"query":{...}}` | 统计，可选过滤 |
| `--cron-job` | 无 | 周期边界维护（收尾 overdue + 生成新周期 placeholder） |

---

## 8. 明确「不做」（本轮范围外）

- Web Panel / React SPA / Kanban 拖拽（后续单独加）。
- REST API 服务器（`src/web` 本轮移除，契约已预留路由命名）。
- 提醒/调度触发逻辑（属于外层 heartbeat/cron，不属于 Tracker）。
