# 任务清单：抖音昨日热榜自动更新

**输入**　[规格](spec.md)、[方案](plan.md)、[已完成的来源核验](research.md)、[数据设计](data-model.md)、[接口契约](contracts/douyin-daily.md)和[验收指南](quickstart.md)。本轮沿用来源核验结论。实施中对存档的请求用于固定样本取证、回归及上线验证。

## 阶段 1　准备

- [ ] T001 固定 12 月 10 日真实 HTML 验收样本和 12 月 9 日已完整旧榜，在 `lib/discovery/fixtures/` 保存解析所需的最小样本，按 `specs/003-douyin-daily-board/quickstart.md` 记录原始链接和源时间。记录现有自动精选试跑的未提交文件，保持本单元改动可单独验收和提交。

## 阶段 2　公共基础

- [ ] T002 在 `lib/discovery/douyin-daily-board.test.mjs` 添加日期与时点测试，验证北京时间午夜前后目标日、六个计划时点及其 UTC 对应、重复投递、迟到跨日，使用受控时钟。
- [ ] T003 在 `lib/discovery/douyin-daily-board.ts` 实现北京时间目标日和已发布页面标题共用的日期判断，满足 T002；采用 [数据设计](data-model.md) 的 `douyin_reading_editions.board_date`。
- [ ] T004 在 `supabase/migrations/` 新增抖音独立批次与服务端专用认领、登记和读取 RPC。按 [数据设计](data-model.md) 实现 `douyin_reading_editions.board_date`、`trends`、`source_url`、`source_captured_at`、`fetched_at`、`last_attempt_slot`、`lease_until`、`published_at`、`last_failure`。登记名单与 `hot_topics.id`、`hot_topics.curated_at` 同事务写入，首次有效名单冻结，禁止公开角色认领或登记。验证冲突日期、重复计划时点和过期租约不会覆盖既有状态。

## 阶段 3　用户故事 1 · 自动获取昨日榜并保存解读（P1）

**独立验收**　固定北京时间 12 月 11 日，读取 12 月 10 日存档并由后台完成准备。首开十篇详情已有正文与引用，浏览器生成请求为零。

- [ ] T005 [US1] 在 `lib/discovery/douyin-daily-board.test.mjs` 加入存档结构检查。真实样本返回 1–10 名、22:00 源时间及第 1 名置顶。第 2 名带 `data-top` 仍不应判为置顶。错日、少项、重复名次和错表的响应应被拒绝。
- [ ] T006 [US1] 在 `lib/discovery/douyin-daily-source.ts` 实现服务端取源和前十校验。固定已验证的来源域和日期页，检查响应、榜单日期、源时间、名次、标题、条目链接及热度栏置顶标记；分类处理 404、超时和 429。输出按 [数据设计](data-model.md) 对应 `douyin_reading_editions.trends`、`source_url`、`source_captured_at`、`fetched_at`，通过 T005。
- [ ] T007 [US1] 在 `netlify/functions/refresh-douyin-board.mjs` 接入北京时间 00:20 首跑和 01:20、03:20、07:20、13:20、19:20 补跑。以 [数据设计](data-model.md) 的 `douyin_reading_editions.board_date` 和 `last_attempt_slot` 去重，复用既有签名投递；已发布跳过，遵从来源额外限流等待。只替换 `netlify/functions/refresh-baidu-board.mjs` 中旧抖音快照的重复派发，保留百度和单篇试点调度。
- [ ] T008 [US1] 在 `netlify/functions/prewarm-baidu-briefings-background.mjs` 和 `lib/supabase/douyin-topics.ts` 接入抖音认领、取榜、冻结名单和补稿。复用现有阶段并发、超时与缓存。已有名单就只补缺项，已发布直接跳过，记录 [数据设计](data-model.md) 中的 `douyin_reading_editions.lease_until` 和 `last_failure`。错日或过期投递不会启动生成，旧试跑改动保留在其所属范围。
- [ ] T009 [US1] 在 `app/api/topics/[topicId]/[action]/route.ts` 接入服务端登记的动态主题和实际榜单日期。新条目生成动作先验签，再复用取资料、补查、写稿、存稿及主线整理。存稿沿用 [数据设计](data-model.md) 的 `knowledge_cards.topic_id`、`card`、`created_at` 和 `evidence_sources.topic_id`、`source_id`、`url`、`body`；验证无签名请求不写入、不调用生成。
- [ ] T010 [US1] 在 `app/topics/[topicId]/page.tsx` 按主题所属的已发布批次读取动态详情与原始存档来源，保留 `lib/discovery/douyin-snapshot.ts` 中旧榜和固定精选的主题 ID。验证待发布动态条目无公开正文入口，旧拜仁、WTT 地址和已有增强仍可用。

## 阶段 4　用户故事 2 · 旧榜回退与完整切换（P1）

**独立验收**　用真实 12 月 10 日名单分两段验证：9/10 时旧榜仍完整且标明 12 月 9 日；第 10 篇正文及引用齐备后，日期、来源与十个地址一同切换。

- [ ] T011 [US2] 在 `specs/003-douyin-daily-board/quickstart.md` 对应的本地受控验收中准备 9/10、有第十张卡但缺引用、10/10 三种状态，并加入重复发布、过期租约与迟到旧批次的检查。固定同一批次和同一发布入口，保存每阶段的数据库和首页证据。
- [ ] T012 [US2] 在 `supabase/migrations/` 添加当期就绪判断与整期发布 RPC，认领缺项和最终发布共享就绪判断。按 [数据设计](data-model.md) 核对 `knowledge_cards.card` 的可呈现正文及 `evidence_sources.topic_id`、`source_id`、`url`、`body`，只在十条有效且租约未过期的事务中写入 `douyin_reading_editions.published_at`。较旧批次不能覆盖新批次。
- [ ] T013 [US2] 在 `netlify/functions/prewarm-baidu-briefings-background.mjs` 将抖音补稿结果接入 T012 的发布 RPC；在 `app/page.tsx` 和 `lib/supabase/douyin-topics.ts` 只读一份最近已发布的完整批次。按 [数据设计](data-model.md) 整体读取 `douyin_reading_editions.trends`、`board_date`、`source_url`、`source_captured_at`；无新批次则显示完整旧榜的实际日期及提示，空库有明确状态。精选仍用固定入口。
- [ ] T014 [US2] 按 `specs/003-douyin-daily-board/quickstart.md` 执行同一真实存档的 9/10 与 10/10 验收。核对第十篇缺引用时也保留旧榜。截图及记录 12 月 9 日完整十篇到 12 月 10 日完整十篇的切换，逐条核对首开与请求，并抽查引用和刷新。受控样本与真实生成的结果分别写入 `docs/首次公网验收.md`。

## 最终阶段　回归、侧边浏览器与交付

- [ ] T015 运行 `package.json` 中的静态检查和生产构建、TypeScript 检查，以及新旧榜单核心单测。按 `specs/003-douyin-daily-board/quickstart.md` 做首页、旧精选和详情冒烟，将失败、复修结果或待复验项目写入 `docs/首次公网验收.md`。
- [ ] T016 在已授权的公网部署上独立留存一次无访客触发的定时运行证据，对照 `netlify/functions/refresh-douyin-board.mjs` 的调度、后台实际生成日志和公开批次。入队记录不能代替保存与发布时间，有未观测的项目则标待复验并记录原因。
- [ ] T017 按 `specs/003-douyin-daily-board/quickstart.md` 保持本地服务运行，把验收入口留在 Codex 侧边浏览器。负责人手动核对 9/10 的旧榜日期、10/10 的新榜切换、详情引用和刷新，反馈写入 `docs/首次公网验收.md`。
- [ ] T018 负责人确认后更新 `progress.md`、`AGENTS.md`、`docs/首次公网验收.md` 与任务勾选，明确已实测和待复验项，只提交本开发单元相关文件。

## 依赖顺序

- T001 → T002 → T003。T004 的存储与权限设计可与日期实现独立推进，接入后共同验证。
- T001 → T005 → T006。T007 依赖日期时点和批次认领。T008 依赖取源、登记和调度，能与 T009 的动态阶段适配分工，集成时先登记再发起解读。
- T004、T009 → T011 → T012。T010、T012 → T013 → T014。用真实存档完成 9/10 和 10/10 的同路径回归后，再走自动检查与预览交接。
- T015 后可分别安排 T016 公网自然窗口和 T017 本地手动验收。确认人工结果并记录公网通过或待复验后执行 T018。
