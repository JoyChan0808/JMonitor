# JMonitor — AI 用量实时监控

一款轻量、高颜值的桌面实时监控工具，集中展示 **Claude Code / Codex / Gemini（Antigravity）** 的 5 小时与每周额度、重置倒计时、模型分布、缓存命中、API 折算费用、每日日历热力图以及后台任务统计。

- **零 Token 消耗**：不调用任何大模型，纯本地扫描三家客户端日志；Codex 与 Gemini 的官方剩余百分比通过本机 CLI 的只读配额接口获取。
- **黑曜石冬日飘雪皮肤**：极简深色玻璃质感 + 可一键开关的双层飘雪特效；支持 **`238 × 226` 超迷你半透明悬浮窗**（平时 68% 熏黑半透明融于桌面，鼠标移上自动变不透明）。
- **全自动路径识别**：全部采用相对路径与环境变量自动探测，拉下来即可直接运行，无任何硬编码个人目录。

---

## 快速开始

### 1. 安装依赖
```bash
git clone https://github.com/JoyChan0808/JMonitor.git
cd JMonitor
npm install
```

### 2. 启动
- **Windows**：直接双击根目录的 `JMonitor.exe`（无黑框，支持固定到任务栏）
- **通用命令**：
  ```bash
  npm start
  ```
- 如需重新编译 Windows 启动器 `JMonitor.exe`（自动嵌入图标并刷新系统图标缓存）：
  ```bash
  npm run build:exe
  ```

---

## 自动识别的数据目录

默认无需手动配置，程序会自动按以下顺序探测（也可在「设置 → 数据目录」中覆写）：

| 平台 | 自动识别路径 | 额度来源 |
|---|---|---|
| **Claude** | `$CLAUDE_CONFIG_DIR/projects` → `~/.claude/projects` | 终端版 `statusLine` 官方同步 / 本地日志估算（支持一键校准） |
| **Codex** | `$CODEX_HOME/sessions` → `~/.codex/sessions` | 官方（`codex app-server` 只读配额接口，不耗额度） |
| **Gemini (Antigravity)** | `$GEMINI_HOME/antigravity{,-cli}/brain` → `~/.gemini/antigravity{,-cli}/brain` | 官方（`agy usage --json`） |

> 个人配置、校准系数和扫描缓存保存在系统用户目录（Windows `%APPDATA%/jmonitor/`、macOS `~/Library/Application Support/jmonitor/`、Linux `~/.config/jmonitor/`），不会污染仓库目录。

---

## 进阶配置

### 1. 校准 Claude 估算额度
如果主要在桌面版 Claude 使用（未触发终端状态栏）：打开右上角 **设置 → Claude 估算额度**，填入官方用量页显示的百分比并点击「校准」，程序会先重扫最新日志再自动反推额度上限。

### 2. 启用 Claude Code 终端官方额度同步（可选）
在 `~/.claude/settings.json` 中添加：
```json
{
  "statusLine": {
    "type": "command",
    "command": "node <你的JMonitor路径>/tools/claude-statusline.js"
  }
}
```
在终端版 Claude Code 对话后，JMonitor 会自动切换为官方实时百分比。

### 3. 自定义模型价格
价格表默认定义在 `src/pricing.js`，也可在设置中通过 JSON 覆盖或追加自定义模型单价。
