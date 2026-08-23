# 贡献指南

感谢帮助改进 codec 架构文档。仓库以可审阅、可复现、无失效资源为基本要求。

## 开始之前

1. 从最新 `main` 创建短生命周期分支。
2. 安装 `requirements.txt` 中的 Python 依赖；需要生成 Graphviz 图时，同时安装
   系统 `dot` 可执行文件。
3. 阅读 `GENERATING.md` 和所修改模块的 README，确认生成源与发布产物的对应关系。

## 修改原则

- 文档和资源使用仓库相对路径；不要写入作者机器的绝对路径。
- 新增或修改 CDN 依赖时必须锁定完整版本，并在模块 README 中说明联网要求。
- 不要链接需要登录的附件、已归档仓库或临时分享地址。
- 生成脚本与生成结果应在同一个 Pull Request 中提交，避免文档漂移。
- 不要把测试、备份或一次性导出文件放入 GitHub Pages 的正式文档目录。
- 大型二进制资源应先说明来源、许可证、必要性和更新方法。

## 本地检查

提交前至少运行：

```bash
python scripts/check_repository.py
python scripts/check_generated_assets.py
python -m compileall -q .
git diff --check
```

若生成脚本有改动，还应按 `GENERATING.md` 重新生成对应资源，并确认差异仅包含
预期内容。

## Pull Request

Pull Request 应聚焦一个主题，说明问题、修改范围、验证方式以及可见效果。修改
HTML 或图形时请附截图；修改生成逻辑时请同时列出输入、输出和复现命令。

所有贡献均按仓库 `LICENSE` 中的 CC BY-NC 4.0 条款发布。提交 Pull Request
即表示你有权提供相关内容，并同意按该许可证分发。
