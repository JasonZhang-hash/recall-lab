# Recall Lab

AI Engineering题库与间隔复习网页。由已有“查看我桌面名为recall web server的题库，现在uii”对话项目整理，2026-11-23。

## 运行

Windows双击 `start-server.bat`，或手动：

```powershell
python -m venv .venv
.venv\Scripts\python -m pip install -r requirements.txt
.venv\Scripts\python -m uvicorn server:app --host 127.0.0.1 --port 8765
```

打开 `http://127.0.0.1:8765`。首次使用创建空SQLite数据库，原设备学习记录没有随代码提交。离线版本在 `offline/index.html`（若存在），学习记录依赖各浏览器localStorage；它不会通过GitHub自动共享进度。

## 文件地图

| 路径 | 内容 |
| --- | --- |
| server.py | FastAPI，SQLite状态，ETag/If-Match版本控制 |
| static/index.html | 当前服务端主页面及内嵌题库 |
| question-bank/questions.json | 导出的结构化题库 |
| question-bank/source-manifest.json | 逐章来源与配额 |
| question-bank/quality-report.json | 历史题库检查报告 |
| question-bank/audit-before-rebuild.md | 重建前问题审计 |
| history | 内容确实不同的旧HTML快照 |
| tools | 同步内嵌题库的原脚本 |
| start-server*.ps1/.bat | 本机、LAN与外网启动入口 |
| Dockerfile | 已有容器构建配置 |

`tools/sync-recall-lab-question-bank.mjs` 保留原始实现，写死旧Desktop路径且会扫描并修改多个HTML；迁移后必须先改路径与目标范围，不应直接运行。原目录曾生成 `rebuild_recall_bank.py`，当前本地搜索未找回，缺失已记录；题库与审计结果仍在。

只上传现有服务版源码，没有启动LAN/外网或部署服务。外网脚本运行时才要求设置密码；操作说明见 [原服务版README](docs/original-server-readme.md)。`data/`、SQLite/WAL、.venv和cloudflared.exe不入库。历史HTML按内容去重，避免同内容重复归档；映射见 docs/ARCHIVE.md。

课程来源：[AI Engineering from Scratch](https://github.com/rohitg00/ai-engineering-from-scratch)。静态题库和服务端分别保留，是否已同步以当前文件检查为准，不能仅凭旧对话中的1113题结论判断。
