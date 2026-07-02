---
name: image-recognition
description: 图像识别能力。当用户发送图片、截图、扫描件，要求提取文字（OCR）或描述图片内容时触发。
---

# 图像识别

## 概述

本 Skill 为 Codex 提供图像识别能力，支持两条链路：

1. **OCR 文字识别** — 从图片/截图/扫描件中提取文字。纯本地运行，无需网络，无需 API Key。
2. **图片内容描述** — 识别物体、场景、人物，输出自然语言描述。通过 **Groq API**（免费层可用）实现，也支持 OpenAI Vision API 作为备选。

---

## 何时触发

当用户提出以下类型的需求时，优先使用本 Skill：

- "帮我提取这张图片里的文字"
- "这张截图里写了什么？"
- "识别这张扫描件/文档的内容"
- "请描述这张图片里有什么"
- "这张照片里是什么场景？"

支持的图片格式：PNG、JPG/JPEG、GIF、BMP、TIFF、WebP。

---

## 前置准备

### 1. 安装依赖（首次使用）

```bash
cd <skill 目录>
node scripts/install_deps.js
```

这会安装 tesseract.js（OCR 引擎）和 sharp（图片预处理工具）。

### 2. API 设置（仅图片描述需要）

图片描述需要通过 Groq API 调用视觉模型。免费层无需信用卡。

1. 注册 https://console.groq.com
2. 生成 API Key：https://console.groq.com/keys
3. 设置环境变量或通过命令行传入：

```bash
# 方式一：环境变量
set GROQ_API_KEY=gsk_xxx

# 方式二：命令行参数
node scripts/recognize.js photo.jpg --mode describe --api-key gsk_xxx
```

---

## 工作流程

### 流程一：OCR 文字识别（默认，零配置）

```
用户发送图片 → Codex 读取图片路径
             → 调用 node scripts/recognize.js <图片路径>
             → 解析返回的 JSON 结果
             → 提取 OCR 文字内容
             → 呈现给用户
```

**执行步骤：**

1. 确认图片文件路径
2. 运行 `node <skill 目录>/scripts/recognize.js "<图片路径>" --mode ocr [--lang <语言代码>]`
3. 从 JSON 输出中提取 `ocr.text` 字段
4. 将识别结果呈现给用户，包括置信度信息

**参数说明：**
- `--lang`：语言代码，默认 `chi_sim+eng`（中英文）。详见 `references/tesseract-ocr.md`
- `--mode ocr`：仅执行 OCR

**示例：**

```bash
# 默认中英文混合识别
node scripts/recognize.js "C:\path\to\screenshot.png" --mode ocr

# 纯英文识别
node scripts/recognize.js "C:\path\to\image.jpg" --mode ocr --lang eng
```

### 流程二：图片内容描述（需 API Key）

```
用户发送图片 → 确认用户有 Groq API Key
             → 调用 node scripts/recognize.js <图片路径> --mode describe --api-key <key>
             → 解析返回的 JSON 结果
             → 提取 description.text 字段
             → 呈现描述内容给用户
```

**执行步骤：**

1. 确认图片文件路径
2. 确认用户有 Groq API Key（环境变量 `GROQ_API_KEY` 或 `--api-key` 参数）
3. 运行 `node <skill 目录>/scripts/recognize.js "<图片路径>" --mode describe --api-key <key>`
4. 从 JSON 输出中提取 `description.text` 字段
5. 将描述内容呈现给用户

**参数说明：**
- `--backend`：后端选择，`groq`（默认）或 `openai`
- `--model`：模型名（Groq 默认: `meta-llama/llama-4-scout-17b-16e-instruct`）
- `--api-key`：API Key

### 流程三：同时执行 OCR 和图片描述

```bash
node scripts/recognize.js "<图片路径>" --mode all --api-key gsk_xxx
```

---

## 工具脚本

### scripts/recognize.js — 核心识别脚本

统一入口，支持 OCR、图片描述和两者同时执行。

**输出格式（JSON）：**
```json
{
  "image": "图片路径",
  "mode": "ocr|describe|all",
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

### scripts/install_deps.js — 依赖安装

安装 tesseract.js 和 sharp。需 Node.js 环境。

---

## 参考文档

- `references/tesseract-ocr.md` — Tesseract.js 详细用法、语言支持、性能优化
- `references/vision-api.md` — Groq API 和 OpenAI Vision API 调用方式、模型推荐

---

## 注意事项

1. **OCR 是纯本地运行**，首次使用某种语言时需下载语言包（tesseract.js 自动完成）
2. **图片描述通过 Groq API**，需要注册 Groq 账号获取免费 API Key
3. Groq 免费层限制：~30 次请求/分钟，~14,400 次/天
4. 图片文件较大时（超过 2000px 或 3MB），建议先缩小尺寸，避免处理超时
5. 对于低质量扫描件，用 sharp 做预处理（灰度化、增强对比度）能显著提升 OCR 识别率
