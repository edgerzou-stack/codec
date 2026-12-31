# Proposal
## Why
七个子系统分散在 22 页，流水线方案缺少统一输入与比较口径。读者需要能从公式追到每拍数据的实验环境。
## What Changes
新增离线入口、旧页索引、可复现实验和跨模块性能预算。先做 RDOQ，再逐章核验迁移。保留旧版原路径和 main。
## Capabilities
### New Capabilities
- `codec-course` 课程检索、证据与迁移
- `codec-experiments` 数值和周期实验
### Modified Capabilities
无。
## Impact
仅在 codec 分支新增静态站点、生成源、测试及规划。无私有输入，不改变外仓或线上发布。
