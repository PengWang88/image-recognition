# Image Recognition

图像识别 Skill for Codex — 提供 OCR 文字识别与图片内容描述能力。

## 功能

- **OCR 文字识别** — 从图片、截图、扫描件中提取文字。纯本地运行，无需网络，无需 API Key。
- **图片内容描述** — 识别物体、场景、人物，输出自然语言描述。基于 Groq API（免费层可用），也支持 OpenAI Vision API 作为备选。

## 项目结构

```text
.
├── README.md                       # 项目说明
├── .gitignore                      # Git 忽略规则
├── chi_sim.traineddata             # 简体中文 OCR 语言包（本地缓存）
├── eng.traineddata                 # 英文 OCR 语言包（本地缓存）
└── image-recognition/              # Skill 核心文件
    ├── SKILL.md                    # Skill 定义与使用文档
    ├── package.json                # Node.js 依赖声明
    ├── agents/
    │   └── openai.yaml             # Codex agent 配置
    ├── scripts/
    │   ├── recognize.js            # 核心识别脚本（OCR + 图片描述）
    │   └── install_deps.js         # 依赖安装脚本
    └── references/
        ├── tesseract-ocr.md        # Tesseract.js 参考文档
        └── vision-api.md           # Groq / OpenAI Vision API 参考文档
```

## 快速开始

### 安装依赖

```bash
cd image-recognition
npm install
```

这会安装 tesseract.js（OCR 引擎）和 sharp（图片预处理工具）。

### 使用 OCR 文字识别

```bash
node image-recognition/scripts/recognize.js example.png --mode ocr
```

支持的语言组合（默认 chi_sim+eng 中英文）：

```bash
node image-recognition/scripts/recognize.js example.png --mode ocr --lang eng     # 纯英文
node image-recognition/scripts/recognize.js example.png --mode ocr --lang chi_sim # 纯中文
```

### 使用图片内容描述

需要 Groq API Key（免费注册：https://console.groq.com）：

```bash
set GROQ_API_KEY=gsk_xxx
node image-recognition/scripts/recognize.js photo.jpg --mode describe
```

或通过命令行参数传入：

```bash
node image-recognition/scripts/recognize.js photo.jpg --mode describe --api-key gsk_xxx
```

### 同时执行 OCR 和图片描述

```bash
node image-recognition/scripts/recognize.js photo.jpg --mode all --api-key gsk_xxx
```

## 命令行参数

- `--mode`：识别模式，可选 ocr / describe / all，默认 ocr
- `--lang`：OCR 语言代码（+ 连接多语言），默认 chi_sim+eng
- `--backend`：图片描述后端，可选 groq / openai，默认 groq
- `--model`：视觉模型名称
- `--api-key`：API Key，可用环境变量替代
- `--base-url`：自定义 API 地址

## 输出格式

```json
{
  "image": "图片路径",
  "mode": "ocr",
  "ocr": {
    "text": "识别出的文字内容",
    "confidence": 92.5,
    "error": null
  },
  "description": {
    "text": "图片描述内容",
    "error": null
  }
}
```

## 环境要求

- Node.js 18+
- npm
- 如需图片描述：Groq API Key（免费）或 OpenAI API Key

## 注意事项

- OCR 首次使用某种语言时，tesseract.js 会自动下载对应的语言包
- Groq 免费层限制约 30 次请求/分钟，14,400 次/天
- 超过 2000px 或 3MB 的图片建议先缩放到合适尺寸
- 低质量扫描件可搭配 sharp 做预处理（灰度化、增强对比度）显著提升 OCR 识别率

## 许可

MIT
