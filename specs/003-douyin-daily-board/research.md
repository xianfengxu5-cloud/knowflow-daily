# 研究记录：抖音日榜取源和发布

## 存档的可用性

2026 年 12 月 11 日实际用普通 HTTPS GET 检查此前连续四天和当前日期。各有效 HTML 页面有 51 行主榜，前十数字顺序为 1 至 10。12 月 12 日返回 404。

| 日期 | HTTP | 页面读取时刻（北京时间） | 结论 |
| --- | --- | --- | --- |
| 12 月 07 日 | 200 | 22:05 | 可读的历史样本 |
| 12 月 08 日 | 200 | 22:05 | 可读的历史样本 |
| 12 月 09 日 | 200 | 22:05 | 现有旧榜日期 |
| 12 月 10 日 | 200 | 22:00 | 首个验收样本 |
| 12 月 11 日 | 200 | 14:10 | 核对时仍是当天的途中快照 |

**决定**　用 okdata 按日 HTML 存档作为首版来源，可靠性结论限于已核对的页面。服务方说明以当天最后一次读取归档，页面可在当天较早就存在。只请求北京时间昨日，使用页面实际的读取时间。未发现固定归档时刻、HTML 字段兼容或长期可用性承诺，实施后还要从 Netlify 验证可达性和正常定时运行。 [实时榜及归档说明](https://okdata.online/zh/tools/hot-search/douyin/) · [按日存档](https://okdata.online/zh/tools/hot-search/douyin/archive/) · [12 月 10 日存档](https://okdata.online/zh/tools/hot-search/douyin/2026-12-10/) · [服务条款](https://okdata.online/zh/terms/)

**取字段证据**　HTML 主表包含排名、条目及热度，置顶读自该行热度单元明示的文字。12 月 10 日第 1 和第 2 行都带 `data-top`，第 1 行的热度单元才明确显示置顶。条目取该行名称的第一个链接，忽略辅助搜索入口。时间位于页面的存档说明。日期 Markdown 返回 200 且有前十，但不保留明确的置顶与读取时刻，因此用于人工比对。公开路径对普通客户端可访问，robots 允许公开页面；保存前十必要字段并标可信来源，避免复制整站内容或原始帖子。 [12 月 10 日 Markdown](https://okdata.online/zh/tools/hot-search/douyin/2026-12-10.md) · [robots](https://okdata.online/robots.txt) · [使用政策](https://okdata.online/zh/acceptable-use/)

**考虑过的方案**　Context7 查阅 okdata 接口，文档只提供当前榜单及 `cursor`、`view`、`fields`，没有历史日期参数。实时 API 可以以后另做自建存档，不能回填本需求指定的昨日档案；因此本轮无付费接口或新 key。直接显示当天实时榜也会破坏按昨日核验的规则。 [抖音热搜榜 API](https://okdata.online/zh/apis/douyin/trends/list/) · [历史数据说明](https://okdata.online/zh/answers/douyin-hot-search-api/)

## 调度与锁

**决定**　北京时间 00:20 首跑，再用五个逐渐拉开的时点补跑。按实际昨日日期和计划时点去重，并复用后台认领、签名鉴权、阶段缓存和有限并发。已发布时不再访问来源；已登记有效榜单后只补缺稿。

**依据**　Netlify 定时用 UTC，后台的 `202` 只说明接到任务。短时调度和长时生成分开可维持现有百度链路。上海时间 00:20 是项目留出的缓冲，不是上游保证；锁和幂等会吸收重复投递。 [Netlify 定时函数](https://docs.netlify.com/build/functions/scheduled-functions/) · [Netlify 后台函数](https://docs.netlify.com/build/functions/background-functions/)

## 发布与公开读取

**决定**　继续用现有热点、卡片、来源三类记录，抖音批次只记录日期、固定名单、状态和时间。用服务端事务校验就绪并设置发布时间。保留旧条目所在批次，既有固定精选与增强能力继续按自己的主题 ID 运作。

**依据**　百度发布事务检查卡片行是否存在，抖音按本规格还要核对可呈现正文和来源关联。现有保存过程事务性写入卡片与证据，后台仍需观察失败的重试。页面在现有服务端读路径增加最新抖音已发布批次即可；读者不必发起生成。Supabase 和 Next.js 固定补丁未被 Context7 单独索引，方案同时核对已装 Next.js 文档、仓库迁移和实际调用位置。 [Supabase 数据库函数](https://supabase.com/docs/guides/database/functions) · [Next.js 服务端取数](https://nextjs.org/docs/app/getting-started/fetching-data)

**考虑过的方案**　直接更换代码内 12 月 9 日常量会连同拜仁、WTT 的特殊入口改 ID。复用百度现有批次表会混入不同日期键和刷新节奏。两种做法都不用于本次实现。
