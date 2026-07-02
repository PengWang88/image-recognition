---
name: image-recognition
description: 图像识别能力。当用户发送图片、截图、扫描件，要求提取文字或描述图片内容时触发。
---

# 图像识别

## 概述

本 Skill 为 Codex 提供图像识别能力，所有识别均通过视觉 AI API 实现：

1. **文字提取** — 从图片/截图/扫描件中提取文字（通过视觉模型直接识别，无需本地 OCR 引擎）。
2. **图片内容描述** — 识别物体、场景、人物，输出自然语言描述。

默认使用 **Groq API**（免费层可用），也支持 OpenAI Vision API 作为备选。

---

## 何时触发

当用户提出以下类型的需求时，优先使用本 Skill：

- "帮我提取这张图片里的文字"
- "这张截图里写了什么？"
- "识别这张扫描件/文档的内容"
- "请描述这张图片里有什么"
- "这张照片里是什么场景？"
- "这张图片里是什么？"

支持的图片格式：PNG、JPG/JPEG、GIF、BMP、TIFF、WebP。

---

## 前置准备

### API 设置

所有识别任务均通过 Groq API 调用视觉模型。免费层无需信用卡。

1. 注册 [Groq Console](https://console.groq.com)
2. 生成 API Key：[Groq API Keys](https://console.groq.com/keys)
3. 设置环境变量或通过命令行传入 `--api-key`：

```bash
# 方式一：环境变量
set GROQ_API_KEY=gsk_xxx

# 方式二：命令行参数（优先级更高）
node scripts/recognize.js photo.jpg --mode describe --api-key gsk_xxx
```

无需安装 npm 依赖，脚本只使用 Node.js 内置模块（fs、https、path）。

---

## 工作流程

### 流程一：文字提取

```
用户发送图片 → Codex 读取图片路径
             → 调用 node scripts/recognize.js <图片路径> --extract-text
             → 解析返回的 JSON 结果
             → 提取 text 字段
             → 呈现给用户
```

**执行步骤：**

1. 确认图片文件路径
2. 运行 `node <skill 目录>/scripts/recognize.js "<图片路径>" --extract-text [--api-key <key>]`
3. 从 JSON 输出中提取 `text` 字段
4. 将提取结果呈现给用户

**示例：**

```bash
# 从图片提取文字
node scripts/recognize.js "C:\path\to\screenshot.png" --extract-text

# 指定 API Key
node scripts/recognize.js "C:\path\to\scan.jpg" --extract-text --api-key gsk_xxx
```

### 流程二：图片内容描述

```
用户发送图片 → 确认用户有 Groq API Key
             → 调用 node scripts/recognize.js <图片路径> --mode describe
             → 解析返回的 JSON 结果
             → 提取 description.text 字段
             → 呈现描述内容给用户
```

**执行步骤：**

1. 确认图片文件路径
2. 确认用户有 Groq API Key（环境变量 `GROQ_API_KEY` 或 `--api-key` 参数）
3. 运行 `node <skill 目录>/scripts/recognize.js "<图片路径>" --mode describe [--api-key <key>]`
4. 从 JSON 输出中提取 `description.text` 字段
5. 将描述内容呈现给用户

**参数说明：**
- `--backend`：后端选择，`groq`（默认）或 `openai`
- `--model`：模型名（Groq 默认: `meta-llama/llama-4-scout-17b-16e-instruct`）
- `--api-key`：API Key

### 流程三：同时文字提取和图片描述

```bash
node scripts/recognize.js "<图片路径>" --mode all [--api-key gsk_xxx]
```

---

## 工具脚本

### scripts/recognize.js — 核心识别脚本（仅 Vision API）

统一入口，支持文字提取、图片描述和两者同时执行。

**输出格式（JSON）：**
```json
{
  "image": "图片路径",
  "mode": "extract-text|describe|all",
  "text": "提取出的文字内容（mode 为 extract-text 或 all 时）",
  "text_error": null,
  "description": {
    "text": "图片描述内容",
    "error": null
  }
}
```

---

## 参考文档

- `references/vision-api.md` — Groq API 和 OpenAI Vision API 调用方式、模型推荐

---

## 注意事项

1. **所有识别通过 Groq API**，需要注册 Groq 账号获取免费 API Key
2. Groq 免费层限制：~30 次请求/分钟，~14,400 次/天
3. 图片文件较大时（超过 2000px 或 3MB），建议先缩小尺寸，避免处理超时
4. 文字提取使用专门 prompt 驱动视觉模型完成，对印刷体、屏幕截图效果好；对手写体效果因模型而异
5. 无需安装任何 npm 依赖，仅需 Node.js 运行时
