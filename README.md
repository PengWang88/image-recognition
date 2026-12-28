# Image Recognition · 基于 Groq 视觉 API 的 Codex 图像识别 Skill

![Node.js](https://img.shields.io/badge/Node.js-18%2B-3c873a)
![npm dependencies](https://img.shields.io/badge/npm%20dependencies-0-brightgreen)
![Backend](https://img.shields.io/badge/backend-Groq%20Vision%20API-blue)

## TL;DR

- 一个 Codex Skill + 一个零 npm 依赖的 Node.js CLI：从截图、扫描件、照片中提取文字，或生成图片内容描述，支持 `extract-text` / `describe` / `all` 三种模式。
- 脚本只用 Node.js 内置模块（`fs`、`path`、`https`），无需 `npm install`，没有本地 OCR 引擎或其他后端；所有识别都通过 Groq 的多模态视觉模型完成。
- **图片会发送到 Groq API**：脚本把本地图片整文件读入、Base64 编码为 Data URL 后随 HTTPS 请求发往 `api.groq.com`。这不是本地 OCR，也不是离线工具。
- 结果输出为「可读文本 + 末尾 `--- JSON OUTPUT ---` JSON」，文字提取与图片描述各有独立的 `text` / `error` 字段，便于 Codex 或脚本消费。

## 核心亮点

- **两种能力、三种模式、单一入口**：`scripts/recognize.js` 一个脚本覆盖文字提取、内容描述与两者同时执行；`all` 模式先做文字提取、再做图片描述，串行发起两次相互独立的请求，一次失败不会丢掉另一次的结果。
- **零 npm 依赖，克隆即用**：`package.json` 的 `dependencies` 为空，仅依赖 Node.js 18+ 内置模块；不需要 `node_modules`，`scripts/install_deps.js` 只打印提示、不安装任何东西。
- **只保留一条识别链路**：直接使用 `node:https` 调用 Groq 的 OpenAI 兼容 Chat Completions 接口（`POST /openai/v1/chat/completions`），默认模型 `meta-llama/llama-4-scout-17b-16e-instruct`，可用 `--model` 替换。早期版本中的 Tesseract OCR 与 OpenAI 备选后端已从当前 HEAD 移除。
- **按任务定制的提示词**：文字提取使用专用 system prompt，要求「只输出提取的文字，不要添加任何解释或描述」，并约定无文字时回复「未检测到文字」；描述模式不带 system prompt，用一条 user prompt 覆盖物体、场景、人物、动作、文字。
- **面向 Agent 的输出契约**：每个子任务分别返回 `text` 与 `error`，JSON 以固定标记起始；文件/参数硬错误走 stderr 与退出码 1，API 层面的失败保留在 JSON 错误字段里，由调用方按字段判断。

## 技术栈

| 层 | 选型 |
|----|------|
| 运行时 | Node.js 18+（CommonJS，仅使用内置 `fs`、`path`、`https`） |
| 识别后端 | Groq Chat Completions API（视觉模型，OpenAI 兼容格式） |
| 默认模型 | `meta-llama/llama-4-scout-17b-16e-instruct` |
| Skill 形态 | Codex Skill：`SKILL.md` + `agents/openai.yaml` + `scripts/` + `references/` |
| npm 依赖 | 无（`dependencies: {}`） |

## 架构与工作流程

```mermaid
flowchart TD
    A["命令行调用：图片路径 + 选项"] --> B["parseArgs 解析参数"]
    B --> C{"文件存在且扩展名受支持？"}
    C -->|"否"| ERR["stderr 输出 [ERROR]，退出码 1"]
    C -->|"是"| D{"mode 转小写"}
    D -->|"extract-text 或 all"| T["extractText：专用 system + user 提示词"]
    D -->|"describe 或 all"| S["describeImage：单条 user 提示词"]
    T --> G["callGroqAPI：解析 Key → 整文件读取 → Base64 Data URL"]
    S --> G
    G --> H["POST api.groq.com /openai/v1/chat/completions"]
    H --> I["解析 choices[0].message.content（trim）或 error.message"]
    I --> J["stdout：可读结果 + --- JSON OUTPUT --- + JSON"]
    ERR --> Z["结束"]
    J --> Z
```

一次 `all` 调用中，文字提取请求完成后才会发起描述请求；两次请求各自重新读取并 Base64 编码图片文件，各自计入 Groq 请求次数，也各自处理错误。

## 快速开始

### 环境要求

- Node.js 18+，且 `node` 在 `PATH` 中（版本要求来自原 README / `SKILL.md`；本次验证使用的是 Node.js v24.22.3）。
- 一个 Groq API Key：到 [Groq Console](https://console.groq.com) 注册，在 [API Keys](https://console.groq.com/keys) 页面创建。仓库 `references/vision-api.md` 称免费层无需信用卡，具体额度与政策以 Groq 当前页面为准。
- 无需 `npm install`。如想确认环境，可运行 `node image-recognition/scripts/install_deps.js`，它只打印「当前版本无需安装 npm 依赖」。

### 设置 API Key

方式一：环境变量（推荐，避免 Key 进入命令历史或进程列表）

```powershell
# Windows PowerShell（仅当前会话生效）
$env:GROQ_API_KEY = "gsk_你的真实Key"
```

```bat
:: Windows CMD
set GROQ_API_KEY=gsk_你的真实Key
```

```bash
# macOS / Linux
export GROQ_API_KEY=gsk_你的真实Key
```

方式二：命令行传 `--api-key gsk_你的真实Key`。两者同时提供时 `--api-key` 优先于 `GROQ_API_KEY`。

### 运行（在仓库根目录执行）

```bash
# 提取图片文字（默认模式，--extract-text 可省略）
node image-recognition/scripts/recognize.js screenshot.png
node image-recognition/scripts/recognize.js screenshot.png --extract-text

# 描述图片内容
node image-recognition/scripts/recognize.js photo.jpg --mode describe

# 同时提取文字和描述
node image-recognition/scripts/recognize.js photo.jpg --mode all --api-key gsk_你的真实Key

# 查看帮助
node image-recognition/scripts/recognize.js --help
```

也可以 `cd image-recognition` 后运行 `node scripts/recognize.js <图片路径> ...`（`SKILL.md` 中的示例采用这种形式）。

## 安装为 Codex Skill

仓库里的 `image-recognition/` 子目录（不是仓库根目录）是一个结构完整的 Codex Skill：`SKILL.md` 带 YAML front matter，声明 `name: image-recognition` 与触发描述；`agents/openai.yaml` 提供界面显示名 `Image Recognition` 与简介；`scripts/` 与 `references/` 需随目录一起保留。

1. 克隆仓库：

   ```bash
   git clone https://github.com/PengWang88/image-recognition.git
   ```

2. 把 `image-recognition/` 整个目录复制到 Codex 的技能目录，目录名保持 `image-recognition`：

   ```powershell
   # Windows PowerShell：用户级技能目录
   Copy-Item -Recurse image-recognition "$env:USERPROFILE\.codex\skills\image-recognition"
   ```

   ```bash
   # macOS / Linux：用户级技能目录
   cp -r image-recognition ~/.codex/skills/image-recognition
   ```

   > 用户级技能目录的常见约定是 `~/.codex/skills/`（Windows 为 `%USERPROFILE%\.codex\skills\`），部分场景也使用项目级 `.codex/skills/`。具体发现路径与加载方式以你使用的 Codex 版本文档为准；仓库未附带自动安装脚本，`install_deps.js` 也不负责复制 Skill。

3. 确认 Codex 的运行环境能找到 `node`（Node.js 18+），并已设置 `GROQ_API_KEY`（或调用时传 `--api-key`）。

4. 重启或刷新 Codex 会话后，用自然语言触发，例如「帮我提取这张图片里的文字」「这张照片里是什么场景？」（触发示例见 `image-recognition/SKILL.md`）。

安装后，Codex 按 `SKILL.md` 的流程执行 `scripts/recognize.js` 并解析其 JSON 输出；不安装 Skill 也可以直接在终端运行脚本。

## 使用指南

### 命令行语法与参数

```text
node image-recognition/scripts/recognize.js <图片路径> [选项]
```

- 第一个位置参数必须是图片路径，脚本会用 `path.resolve` 将其转为绝对路径；选项必须放在图片路径之后（放在前面会被当成图片路径，已验证：`--mode describe <图片>` 报「文件不存在」）。
- 不带任何参数，或参数中任意位置出现 `--help` / `-h` 时，打印用法并以退出码 0 结束，不读取图片、不调用 API。
- 未知选项会被静默忽略。

| 参数 | 取值 | 默认 | 行为 |
|------|------|------|------|
| `--mode <mode>` | `extract-text` / `describe` / `all`（大小写不敏感） | `extract-text` | 选择模式，值统一转小写。**脚本不校验非法模式**：传入未知值时不执行任何任务、不调用 API，JSON 只含 `image` 与 `mode`，退出码仍为 0。 |
| `--extract-text` | 无值 | — | 等价于 `--mode extract-text`。与 `--mode` 同时出现时，后出现者生效（已验证两种顺序）。 |
| `--model <model>` | Groq 模型 ID | `meta-llama/llama-4-scout-17b-16e-instruct` | 原样写入请求体的 `model` 字段，必须是你的 Groq 账号可用且支持图像输入的视觉模型。`references/vision-api.md` 还列出 `qwen/qwen3.6-27b`，本次未实测。 |
| `--api-key <key>` | Groq API Key | 环境变量 `GROQ_API_KEY` | 优先于环境变量；两者都为空时写入错误「API Key 未提供」，退出码仍为 0。 |
| `--help`, `-h` | 无值 | — | 打印帮助并退出，退出码 0。 |

参数解析的边界行为（均已在本地验证）：

- `--mode` 后没有取值：`main()` 中执行 `undefined.toLowerCase()` 触发未捕获异常，stderr 输出 `[ERROR] 未捕获异常: Cannot read properties of undefined (reading 'toLowerCase')`，退出码 1。
- `--model`、`--api-key` 后没有取值：等同于未指定，分别回退到默认模型、环境变量或缺少 Key 的处理。
- 选项缺少取值时脚本不做专门的参数校验；把选项写在图片路径前面也不会得到用法提示，而是按文件不存在处理。

### 三种模式与提示词

| 模式 | 请求次数 | 提示词 | JSON 字段 |
|------|---------|--------|-----------|
| `extract-text`（默认） | 1 | system + user | `text`、`text_error` |
| `describe` | 1 | 仅 user（无 system） | `description.text`、`description.error` |
| `all` | 2（串行） | 依次执行上面两组 | 以上 4 个字段全部出现 |

提示词硬编码在 `recognize.js` 中，原文如下：

```text
# extract-text 的 system prompt
你是一个专业的文字提取助手。你的任务是精确、完整地提取图片中的所有文字内容。

# extract-text 的 user prompt
请提取这张图片中的所有文字内容，保持原文格式和顺序。只输出提取的文字，不要添加任何解释或描述。如果图中没有可识别的文字，请明确说明「未检测到文字」。

# describe 的 user prompt（不带 system prompt）
请详细描述这张图片中的内容，包括物体、场景、人物、动作、文字等。
```

请求体的固定部分：`max_tokens: 2048`；图片以 `{"type": "image_url", "image_url": {"url": "data:<mime>;base64,<Base64 数据>"}}` 随 user 消息发送；未设置 `temperature` 等其他采样参数。返回内容取 `choices[0].message.content`（不存在时按空字符串处理）并去除首尾空白。

### 支持的图片格式与编码

```text
扩展名（大小写不敏感） → 请求里的 MIME 类型
.png        → image/png       .jpg / .jpeg → image/jpeg
.gif        → image/gif       .bmp         → image/bmp
.tiff / .tif → image/tiff     .webp        → image/webp
```

- 文件存在性用 `fs.existsSync` 检查，格式只按扩展名判断；不读取文件头、不校验真实图片格式、分辨率或像素尺寸。
- 扩展名合法但内容不是图片的文件也会被 Base64 编码并发送（已用本地 stub 验证）；是否被接受取决于 Groq 服务端。
- 上述 8 个扩展名之外一律报错并以退出码 1 结束（例如 `.txt`、`.heic`、`.pdf` 不支持）。
- 图片通过 `fs.readFileSync` 整个读入内存后做 Base64 编码，Data URL 直接放在请求体里；脚本不做缩放、裁剪、格式转换或压缩。

### 输出格式

stdout 先打印可读结果（横幅、任务标题、分隔线、提取的文字或描述），最后打印 `--- JSON OUTPUT ---` 与美化后的 JSON：

```text
--- JSON OUTPUT ---
{
  "image": "/absolute/path/to/photo.jpg",
  "mode": "all",
  "text": "…",
  "text_error": null,
  "description": {
    "text": "…",
    "error": null
  }
}
```

> 上例仅展示字段结构，`…` 为占位符，不是真实识别结果。`all` 模式同时含 `text`、`text_error` 与 `description`；`extract-text` 与 `describe` 只含各自对应的字段。

| 字段 | 类型 | 出现条件 | 说明 |
|------|------|----------|------|
| `image` | string | 始终 | `path.resolve` 后的图片绝对路径 |
| `mode` | string | 始终 | 转为小写后的模式值（非法模式按输入小写原样输出） |
| `text` | string | `extract-text` / `all` | 提取的文字；失败或模型返回空内容时为 `""` |
| `text_error` | string \| null | `extract-text` / `all` | 文字提取的失败原因；成功为 `null` |
| `description.text` | string | `describe` / `all` | 描述内容；失败或模型返回空内容时为 `""` |
| `description.error` | string \| null | `describe` / `all` | 描述任务的失败原因；成功为 `null` |

由于 stdout 是可读文本与 JSON 的混合输出，脚本或 Agent 消费时请从 `--- JSON OUTPUT ---` 标记之后截取 JSON，不要假定整个 stdout 都是合法 JSON。错误与警告通过 stderr 输出（`console.error` / `console.warn`）。

### 隐私与数据流（重要）

- **不是本地 OCR**。当前 HEAD 的文字提取与图片描述全部通过 Groq API 的视觉模型完成；脚本不包含本地 OCR 引擎，也不支持其他后端。
- 每次识别时，脚本会把图片完整读入内存、Base64 编码为 `data:<mime>;base64,...`，连同提示词通过 HTTPS POST 发送到 `https://api.groq.com/openai/v1/chat/completions`。**图片内容会离开本机并交给 Groq 处理**；Groq 如何存储、保留和使用这些数据取决于其条款与隐私政策（仓库内没有相关说明，本次也未联网核实）。
- 涉及敏感、未公开或受合规约束的图片时，请先确认你的组织要求与 Groq 政策，或不要使用本工具。
- API Key 通过 `Authorization: Bearer <key>` 请求头发送。优先用环境变量 `GROQ_API_KEY`，不要把 Key 写在命令行参数里（可能留在 shell 历史或进程列表中），也不要把真实 Key 写进仓库文件（`.gitignore` 只忽略 `node_modules/` 与 `*.traineddata`，不包含任何 Key 文件）。
- 脚本不写结果缓存文件，结果只打印到当前终端，不向 `api.groq.com` 之外的地址发送数据（API 地址硬编码在 `GROQ_CONFIG.baseUrl`，没有自定义端点参数）。

### 错误处理与排查

| 现象 | 输出位置 | 退出码 | 说明与处理 |
|------|----------|--------|------------|
| `[ERROR] 文件不存在: <path>` | stderr | 1 | 路径拼写错误、相对路径基准不对，或把选项写在了图片路径前面 |
| `[ERROR] 不支持的图片格式: .<ext>。支持的格式: ...` | stderr | 1 | 扩展名不在白名单，转换为受支持格式后重试 |
| `[ERROR] 需要 Groq API Key。` 且 JSON 中出现 `"API Key 未提供"` | stderr + JSON | 0 | 设置 `GROQ_API_KEY` 或传 `--api-key` |
| `[ERROR] API 返回错误: <message>` | stderr + JSON | 0 | 响应体含 `error` 字段；可能原因包括 Key 无效、模型不可用、图片超限或被拒绝、限流等（参考 `references/vision-api.md`），按 `error.message` 排查 |
| `[ERROR] API 调用失败: <message>` | stderr + JSON | 0 | 网络/HTTPS 异常、响应不是合法 JSON、读取图片失败等异常信息 |
| `[ERROR] 未捕获异常: <message>` | stderr | 1 | 例如 `--mode` 缺少取值；补齐参数后重试 |
| `[INFO] 未检测到文字。` / `[INFO] 未返回描述内容。` | stdout | 0 | 模型返回空内容；JSON 中对应 `text` 为 `""`、错误为 `null` |
| `[WARN] 图片较大 (X.XMB)，建议缩小以提高成功率` | stderr | —（继续执行） | 原始文件超过 3.5MB，仅告警，仍会发送请求 |

当 API 返回的 `error.code` 为 `"rate_limit_exceeded"` 时，stderr 还会额外提示「Groq 免费层有频率限制 (~30次/分钟)。稍后再试。」。

## 工程设计与取舍

- **直连 `node:https`，不引入 SDK**：为了保持零依赖、克隆即用，请求体、请求头和 JSON 解析都由脚本自己完成，只依赖 OpenAI 兼容协议。代价是缺少 SDK 自带的重试、超时、代理、流式响应与 HTTP 状态码封装。
- **错误分两层，分别面向人和 Agent**：文件不存在、扩展名不支持在参数校验阶段直接 stderr 报错并以退出码 1 终止；缺少 Key、网络异常、API 返回错误对象、响应非 JSON、读取图片失败等发生在 `callGroqAPI` 的 `try/catch` 内，被写入 JSON 的错误字段，**退出码保持 0**。自动化调用不能只看退出码，必须检查 `text_error` 与 `description.error`。
- **`all` 模式的部分失败隔离**：两个子任务各自捕获错误，一个失败时另一个的结果与错误仍完整写入 JSON。
- **只告警、不拦截的大小检查**：发送前按 `Buffer.byteLength(base64, "base64") / (1024 * 1024)` 换算原始文件大小（MB），超过 3.5MB 仅在 stderr 打印警告并继续发送；脚本不缩放、不硬拒绝。需要注意口径差异：该阈值比较的是原始字节数，而 Base64 编码会让体积膨胀约三分之一，`references/vision-api.md` 记录的 Groq 限制又是「Base64 编码最大 4MB」，两者并不等价；接近或超过限制的图片更可能被服务端拒绝。
- **速率限制处理克制**：只识别 `error.code === "rate_limit_exceeded"` 并给出文字提示，没有自动重试、退避或队列；`all` 模式一次消耗 2 次请求。
- **从 OCR + 双后端收敛到单一视觉 API**：根据 git 提交记录，项目最初使用本地 Tesseract OCR（依赖 `tesseract.js` 与 `sharp`）和 Groq/OpenAI 双后端，随后移除了 OCR 依赖与 OpenAI 后端（提交 `4c1468f`、`0d9aacd`），当前只保留 Groq 视觉 API 一条链路，换来零依赖与统一的行为和输出结构。

## 已知限制

- **必须联网并持有有效的 Groq API Key**，没有离线或本地识别能力；识别质量取决于所选模型。原文档称文字提取对印刷体、屏幕截图、扫描件效果较好，手写体效果因模型而异——这是原项目文档的经验描述，本次未做真实 API 评测。
- **没有超时与重试**：`https.request` 未设置超时，网络卡住时进程可能长期挂起；失败不自动重试。
- **没有自定义端点或代理参数**：`baseUrl` 与默认模型硬编码在 `GROQ_CONFIG` 中，无法切换到自建网关、代理或其他兼容服务。
- **输出长度固定上限**：请求固定 `max_tokens: 2048`（按 token 计），整页密集文字或长描述可能被截断，脚本不检测是否截断。
- **每次只处理一张图片**：没有批处理、目录遍历或多图输入；`all` 模式会对同一张图片读取并 Base64 编码两次。
- **参数与模式校验较弱**：非法 `--mode` 静默不执行任何任务；未知选项被静默忽略；`--mode` 缺值抛未捕获异常；选项必须写在图片路径之后。
- **格式校验只看扩展名**，不校验真实图片内容、分辨率或像素尺寸。
- **大图片不会自动缩放**：超过 3.5MB 只告警；`references/vision-api.md` 记录的 Groq 限制（图片 URL 最大 20MB、Base64 编码最大 4MB、分辨率最大 33 兆像素、每次请求最多 5 张图片）未在脚本中拦截，本次也未联网核实，请以 Groq 当前官方文档为准。
- **「未检测到文字」是模型按提示词返回的文本**，不是脚本的结构化判断；只有模型返回空内容时脚本才打印 `[INFO]`，此时 `text` 仍为 `""`。
- **Groq 免费层额度**（约 30 次请求/分钟、约 14,400 次/天）与模型列表（`references/vision-api.md` 列出 `meta-llama/llama-4-scout-17b-16e-instruct`、`qwen/qwen3.6-27b`）来自仓库参考文档，Groq 可能随时调整，以官网为准；本次未联网核实。

## 项目结构

```text
.
├── .gitignore                          # 忽略 node_modules/ 与 *.traineddata
├── README.md                           # 本文件
└── image-recognition/                  # Skill 核心目录（可整体复制为 Codex Skill）
    ├── SKILL.md                        # Skill 定义：触发条件、流程、注意事项
    ├── package.json                    # 元数据（v1.0.1，private，dependencies 为空）
    ├── agents/
    │   └── openai.yaml                 # Codex 界面显示名与简介
    ├── scripts/
    │   ├── recognize.js                # 唯一识别入口（294 行，Groq API）
    │   └── install_deps.js             # 无依赖提示脚本（仅打印信息）
    └── references/
        └── vision-api.md               # Groq API 参考：模型、限制、示例与错误说明
```

## 验证记录

验证环境：Windows，便携 Node.js v24.22.3，2026-12-28。**未使用真实 Groq API Key，也未发起任何外部网络请求**。为了在不联网的前提下核对请求构造与输出，使用 `node --require` 加载本地 stub 替换 `https.request`，记录脚本发出的请求并返回预置响应；stub 与测试图片只保存在仓库外的临时目录，未提交。

已实际执行并通过的检查：

- **语法**：`node --check` 检查 `image-recognition/scripts/recognize.js` 与 `image-recognition/scripts/install_deps.js`，均退出 0；`package.json` 可被 Node 解析，`dependencies` 为 `{}`、`private` 为 `true`、版本 `1.0.1`；`recognize.js` 的 `require` 仅包含 `path`、`fs`、`https`。
- **帮助**：`--help`、`-h`、带其他参数时的 `--help`、以及无参数，均打印用法并退出 0。
- **文件校验**：不存在的路径 → stderr `[ERROR] 文件不存在`，退出 1；`.txt` → stderr `[ERROR] 不支持的图片格式`，退出 1。
- **无 Key 行为**（环境变量 `GROQ_API_KEY` 未设置）：`extract-text`、`describe`、`all` 三种模式分别输出对应 JSON 字段，错误为 `"API Key 未提供"`，退出码 0；Key 检查发生在建立 HTTPS 请求之前，未触网。
- **参数语义**：`--mode DESCRIBE` 归一化为 `describe`；`--extract-text` 与 `--mode describe` 以后出现者为准；`--mode bogus` 只输出 `image` 与 `mode` 且退出 0；`--mode` 缺值触发未捕获异常并退出 1；未知选项被忽略；选项放在图片路径前被当作路径；`--api-key`、`--model` 缺值时回退到环境变量或默认值。
- **离线 stub 验证请求与响应**：PNG / JPG / GIF / BMP / WebP / TIFF 及大写 `.PNG` 均生成匹配 `data:image/<mime>;base64,` 的图片 URL；请求为 `POST api.groq.com:443 /openai/v1/chat/completions`，带 `Authorization: Bearer <key>`；请求体字段为 `model`、`messages`、`max_tokens`（2048）；默认模型与 `--model custom/x` 透传正确；`extract-text` 的消息角色为 `system` + `user`，`describe` 只有 `user`；`--api-key` 优先于 `GROQ_API_KEY`，仅设环境变量也可用；`all` 模式发出 2 次请求；4.1MB 的 PNG 触发 `[WARN] 图片较大 (4.1MB)` 且继续发送；API 错误对象、`rate_limit_exceeded` 额外提示、非 JSON 响应、空内容、`all` 模式前后两段分别失败的情况均与上文描述一致；扩展名为 `.png` 的纯文本文件也能通过校验被发送。

未运行的验证及原因：

- **真实 Groq API 调用与识别效果**：没有真实 Key，本次验证也刻意不调用任何外部 API，因此真实文字提取/描述质量、模型可用性、真实速率限制与服务端大小限制均未验证。
- **在 Codex 中实际加载并触发该 Skill**：仅静态核对了目录结构与 `SKILL.md` front matter，未在 Codex 会话中实测技能的发现与执行。
- **Node.js 18 实机运行**：仅在 v24.22.3 上执行，版本要求沿用原 README 与 `SKILL.md` 的描述。

仓库当前没有自动化测试套件。

## 许可

仓库当前未包含 `LICENSE` 文件，因此这里不声明具体开源许可。如需复用、分发或用于商业场景，请先联系仓库作者确认授权。
