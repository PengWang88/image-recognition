# 图片内容描述与文字提取参考文档

## 概述

本 skill 通过 **Groq API**（默认，免费）或 **OpenAI Vision API**（备选）
实现图片的文字提取与内容描述。

所有识别均通过多模态视觉模型完成，无需本地 OCR 引擎。

---

## 后端一：Groq（默认，推荐）

### 特点

- **免费层**：~30 次请求/分钟，~14,400 次/天，无需信用卡
- **速度极快**：运行在 LPU 硬件上，推理延迟极低
- **API 兼容 OpenAI 格式**：可以直接用 OpenAI 客户端库，只改 base URL
- **支持多轮对话 + JSON 模式 + 工具调用**

### 注册与获取 API Key

1. 打开 https://console.groq.com
2. 注册账号（支持 Google / GitHub 登录）
3. 进入 API Keys 页面：https://console.groq.com/keys
4. 点击 "Create API Key" 生成密钥（格式：`gsk_xxx`）
5. 免费层无需绑定信用卡

### 支持的视觉模型

| 模型 ID | 上下文长度 | 说明 |
|---------|-----------|------|
| `meta-llama/llama-4-scout-17b-16e-instruct` | 128K | 默认，支持多语言、工具调用、JSON 模式 |
| `qwen/qwen3.6-27b` | 131K | 27B 参数，支持思考模式和非思考模式 |

### 图片限制

- 图片 URL 最大 20MB，Base64 编码最大 4MB
- 分辨率最大 33 兆像素
- 每次请求最多 5 张图片

### 文字提取用法

脚本使用专门的 system prompt 驱动模型精确提取图片中的文字：

```
system: 你是一个专业的文字提取助手。...
user:   请提取这张图片中的所有文字内容，保持原文格式和顺序。
```

对印刷体、屏幕截图、扫描件效果很好；对手写体效果因模型而异。

### API 调用示例（Node.js）

```javascript
const https = require("https");

const payload = JSON.stringify({
  model: "meta-llama/llama-4-scout-17b-16e-instruct",
  messages: [
    {
      role: "system",
      content: "你是一个专业的文字提取助手。..."
    },
    {
      role: "user",
      content: [
        { type: "text", text: "请提取这张图片中的所有文字内容" },
        {
          type: "image_url",
          image_url: {
            url: "data:image/png;base64,<base64编码的图片>"
          }
        }
      ]
    }
  ],
  max_tokens: 2048
});

const req = https.request({
  hostname: "api.groq.com",
  path: "/openai/v1/chat/completions",
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "Authorization": "Bearer gsk_xxx",
  }
}, (res) => { /* 处理响应 */ });
req.write(payload);
req.end();
```

---

## 后端二：OpenAI Vision API（备选）

需要 OpenAI API Key 和可用额度。

### 模型推荐

| 模型 | 特点 |
|------|------|
| gpt-4o-mini | 性价比高，速度快 |
| gpt-4o | 识别更精准，适合复杂场景 |

### 成本估算

- gpt-4o-mini: ~$0.002/张
- gpt-4o: ~$0.04/张

---

## 场景 Prompt 建议

| 场景 | 建议 prompt |
|------|-------------|
| 文字提取 | "提取这张图片中的所有文字内容，保持原文格式和顺序。" |
| 通用描述 | "请详细描述这张图片中的内容，包括物体、场景、人物、动作等。" |
| 文档截图 | "请提取并描述这张截图中的主要内容。" |
| 商品图片 | "请描述这张商品图片，包括外观、颜色、材质、品牌标识等。" |
| 场景识别 | "请识别这张图片中的场景类型（室内/室外/城市/自然等），并描述主要元素。" |
| UI 界面 | "请描述这个界面的布局、控件、功能区域和交互元素。" |

## 错误处理

| 错误 | 原因 | 处理方式 |
|------|------|----------|
| 401 Unauthorized | API Key 无效 | 检查 Key 是否正确 |
| 429 rate_limit_exceeded | Groq 免费层频率超限 | 等待一分钟再试，或升级付费层 |
| 400 Bad Request | 图片格式不支持或过大 | 检查图片格式，缩小尺寸 |
| 图片过大 | Base64 编码超长 | 缩小图片至 3MB 以下 |
