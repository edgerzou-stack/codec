# Spec Delta
## Purpose
让算法和硬件读者通过统一入口找到七个模块中的旧资料和新课程，了解每个结论的适用条件，并能在迁移过程中持续使用原有书签。
## ADDED Requirements
### Requirement: 导航与兼容
站点 SHALL 提供中文搜索、七模块目录和全部旧页面的相对链接。
#### Scenario: 离线检索
- **WHEN** 本地打开首页并搜索 HMVP
- **THEN** 可打开两份相关旧文档，清空后恢复全部 22 项
### Requirement: 课程证据
每章 SHALL 标记简化假设、算例、架构代价及可复核来源。
#### Scenario: 依据不足
- **WHEN** 缺少公开实现或综合数据
- **THEN** 标明模型范围和未验证项，禁止标注为实测
