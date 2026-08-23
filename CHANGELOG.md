# Changelog

本文件记录 codec 架构文档仓库的显著变更。格式参考
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/)，版本号遵循
[Semantic Versioning](https://semver.org/spec/v2.0.0.html)。

## [Unreleased]

## [1.0.0] - 2026-08-23

### Added

- 增加可复现生成环境说明与 Python 依赖清单。
- 增加仓库质量门禁，检查本地链接、HTML 资源、遗留 URL、未锁定 CDN、
  重复 HTML 页面和生成脚本中的机器绝对路径。
- 增加贡献、安全报告、Issue 与 Pull Request 模板。

### Changed

- 将模块文档入口统一到 codec 仓库内的 GitHub Pages 路径。
- 将前端 CDN 依赖锁定到明确版本，并准确说明联网依赖。
- 将 CC BY-NC 4.0 摘要替换为标准完整许可证正文，版权信息移至 `NOTICE`。

### Fixed

- 修复 Inter RDO 和 Rate Control 的失效链接。
- 补齐 CABAC 页面引用的架构图，并移除不安全的旧 polyfill 依赖。
- 将公开文档引用的受限附件迁移为仓库内资源。

### Removed

- 从正式 Pages 文档目录移除临时测试页面、历史备份页面和重复的
  Rate Control 页面副本；这些内容仍可从 Git 历史恢复。

[Unreleased]: https://github.com/edgerzou-stack/codec/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/edgerzou-stack/codec/releases/tag/v1.0.0
