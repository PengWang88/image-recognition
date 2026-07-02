# Image Recognition

图像识别 Skill for Codex — 通过视觉 AI API 提取图片文字和描述图片内容。

## 功能

- **文字提取** — 从图片、截图、扫描件中提取文字。通过 Groq / OpenAI 视觉模型实现，无需本地 OCR 引擎。
- **图片内容描述** — 识别物体、场景、人物，输出自然语言描述。

默认使用 **Groq API**（免费层可用），也支持 OpenAI Vision API 作为备选。

## 项目结构

```text
.
├── README.md                       # 项目说明
└── image-recognition/              # Skill 核心文件
    ├── SKILL.md                    # Skill 定义与使用文档
    ├── package.json                # 依赖声明（仅元数据，无 npm 依赖）
    ├── agents/
    │   └── openai.yaml             # Codex agent 配置
    ├── scripts/
    │   ├── recognize.js            # 核心识别脚本（仅 Vision API）
    │   └── install_deps.js         # 依赖安装脚本（无依赖，仅提示）
    └── references/
        └── vision-api.md           # Groq / OpenAI Vision API 参考文档
```

## 快速开始

无需安装 npm 依赖，仅需 Node.js 18+ 内置模块。

### 设置 API Key

注册 [Groq Console](https://console.groq.com) 获取免费 API Key：

```bash
set GROQ_API_KEY=gsk_xxx
```

或通过命令行参数传入。

### 提取图片文字

```bash
node image-recognition/scripts/recognize.js screenshot.png --extract-text
```

### 描述图片内容

```bash
node image-recognition/scripts/recognize.js photo.jpg --mode describe
```

### 同时提取文字和描述

```bash
node image-recognition/scripts/recognize.js photo.jpg --mode all --api-key gsk_xxx
```

## 命令行参数

| 参数 | 说明 |
|------|------|
| `--mode` | 识别模式：`extract-text` / `describe` / `all`，默认 `extract-text` |
| `--extract-text` | 快捷方式，等价于 `--mode extract-text` |
| `--backend` | 后端：`groq` / `openai`，默认 `groq` |
| `--model` | 视觉模型名称 |
| `--api-key` | API Key，可用环境变量 `GROQ_API_KEY` / `OPENAI_API_KEY` 替代 |
| `--base-url` | 自定义 API 地址 |

## 输出格式

```json
{
  "image": "图片路径",
  "mode": "extract-text",
  "text": "提取出的文字内容",
  "text_error": null,
  "description": {
    "text": "图片描述内容",
    "error": null
  }
}
```

## 环境要求

- Node.js 18+
- Groq API Key（免费）或 OpenAI API Key

## 注意事项

- Groq 免费层限制约 30 次请求/分钟，14,400 次/天
- 超过 2000px 或 3MB 的图片建议先缩放到合适尺寸
- 文字提取对印刷体、屏幕截图效果好；对手写体效果因模型而异

## 许可

MIT
