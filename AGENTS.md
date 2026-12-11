# 项目协作说明

## 项目章程

项目的 MVP 开发范围、验收检查和文档语言遵循[训练营项目章程](.specify/memory/constitution.md)。

## 开发与验收流程

- 每个开发单元依次使用 `speckit-specify`、`speckit-plan`、`speckit-tasks` 和 `speckit-implement`。只有需求有待决问题时使用 `speckit-clarify`。规格、方案、任务和实测记录均使用中文。
- 执行时按任务的入口、证据和通过条件逐项复验，发现可复现的偏差后修复。区分本轮通过、失败和待复验的事项，历史证据注明观察时间和版本。
- 自动检查与冒烟测试后，保留本地服务和 Codex 侧边浏览器验收入口。负责人手动确认后，更新 `progress.md`、`AGENTS.md` 和验收记录，再提交本开发单元的相关文档与代码。
- 当前状态见[进度记录](progress.md)，实测证据见[公网验收记录](docs/首次公网验收.md)，整站执行项见[整站任务清单](specs/002-mvp-site-baseline/tasks.md)。

## Supabase

- 项目为 `training-camp`，项目 ID 为 `xjhtxxnsignhukcpgsfk`，位于默认 Free 组织的新加坡区域。
- 首次运行时，从 `.env.example` 创建 `.env.local`，填入项目 URL 和 Publishable key。通过 `npm ci` 安装依赖，通过 `npm run dev` 启动 Next.js。
- 在 [Supabase 项目 API Keys](https://supabase.com/dashboard/project/xjhtxxnsignhukcpgsfk/settings/api-keys) 的 Secret keys 中复制或创建以 `sb_secret_` 开头的密钥，手动填入 `.env.local` 的 `SUPABASE_SECRET_KEY=`，然后重启开发服务器。该值仅供服务端使用，实际环境文件由 Git 忽略。
- 浏览器用 `lib/supabase/client.ts`，服务端按请求读取用户会话时用 `lib/supabase/server.ts`。两者使用 Publishable key，按数据库 RLS 策略访问。加入登录流程时，按 Supabase SSR 文档配置会话刷新 Proxy 和响应缓存头。
- 需要管理权限时，从受信任的服务端代码调用 `lib/supabase/admin.ts` 的 `createAdminClient()`。Secret key 可绕过 RLS。
- 校验连接时，在 Supabase SQL Editor 执行 `select 1 as connected;`，并分别通过浏览器和服务端客户端运行只读请求。新项目可用 `storage.listBuckets()` 做连通性检查，空数组表示请求成功且当前身份看不到任何 bucket。

## Context7

涉及库、框架、SDK、API、CLI 或云服务的用法、配置、迁移、排错和安装时，先用 Context7 获取最新文档。除非已有精确的 `/org/project` ID，否则先用 `resolve-library-id` 选择最匹配的来源。用 `query-docs` 按独立主题查询，并传入已知版本。答复和实现以查到的文档为依据。纯重构和通用编程问题可以跳过。

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
