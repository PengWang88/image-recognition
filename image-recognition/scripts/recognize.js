#!/usr/bin/env node

/**
 * recognize.js — 图像识别核心脚本
 *
 * 功能：
 *   1. 文字提取：从图片/截图/扫描件中提取文字（通过 Vision API）
 *   2. 图片内容描述：识别物体、场景，描述图像内容
 *   3. 两者同时执行
 *
 * 所有识别均通过视觉 AI API（Groq / OpenAI）完成，无本地 OCR 引擎。
 *
 * 支持的后端：
 *   - groq（默认）：通过 Groq API 调用视觉模型，免费层可用
 *   - openai（备选）：通过 OpenAI Vision API 调用
 *
 * 用法：
 *   node recognize.js <图片路径> [选项]
 *
 * 选项：
 *   --mode extract-text|describe|all  识别模式（默认: extract-text）
 *   --backend groq|openai              视觉模型后端（默认: groq）
 *   --model <模型名>                   模型名
 *   --api-key <key>                    API Key
 *   --base-url <url>                   API 地址（默认由 backend 决定）
 *   --extract-text                     快捷方式，等价于 --mode extract-text
 *
 * 示例：
 *   node recognize.js screenshot.png --extract-text
 *   node recognize.js photo.jpg --mode describe
 *   node recognize.js photo.jpg --mode all --api-key gsk_xxx
 */

const path = require("path");
const fs = require("fs");
const https = require("https");

// ---------- 后端配置 ----------
const BACKENDS = {
  groq: {
    baseUrl: "https://api.groq.com/openai/v1",
    defaultModel: "meta-llama/llama-4-scout-17b-16e-instruct",
    envKey: "GROQ_API_KEY",
  },
  openai: {
    baseUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-4o-mini",
    envKey: "OPENAI_API_KEY",
  },
};

// ---------- CLI 参数解析 ----------
function parseArgs() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes("--help") || args.includes("-h")) {
    printUsage();
    process.exit(0);
  }

  const imagePath = path.resolve(args[0]);
  const opts = {
    mode: "extract-text",
    backend: "groq",
    model: null,
    apiKey: null,
    baseUrl: null,
  };

  for (let i = 1; i < args.length; i++) {
    switch (args[i]) {
      case "--mode":
        opts.mode = args[++i];
        break;
      case "--backend":
        opts.backend = args[++i];
        break;
      case "--model":
        opts.model = args[++i];
        break;
      case "--api-key":
        opts.apiKey = args[++i];
        break;
      case "--base-url":
        opts.baseUrl = args[++i];
        break;
      case "--extract-text":
        opts.mode = "extract-text";
        break;
    }
  }

  return { imagePath, opts };
}

function printUsage() {
  console.log(`

用法: node recognize.js <图片路径> [选项]

选项:
  --mode extract-text|describe|all  识别模式（默认: extract-text）
  --extract-text                    快捷方式，等价于 --mode extract-text
  --backend groq|openai             视觉模型后端（默认: groq）
  --model <模型名>                   模型名
  --api-key <key>                   API Key（也可通过环境变量 GROQ_API_KEY / OPENAI_API_KEY 设置）
  --base-url <url>                  API 地址（默认由 backend 决定）
  --help, -h                        显示帮助

示例:
  node recognize.js screenshot.png --extract-text
  node recognize.js photo.jpg --mode describe --api-key gsk_xxx
  node recognize.js photo.jpg --mode all --api-key gsk_xxx
`);
}

// ---------- 图片校验 ----------
function validateImage(imagePath) {
  if (!fs.existsSync(imagePath)) {
    console.error(`[ERROR] 文件不存在: ${imagePath}`);
    process.exit(1);
  }

  const ext = path.extname(imagePath).toLowerCase();
  const supported = [".png", ".jpg", ".jpeg", ".gif", ".bmp", ".tiff", ".tif", ".webp"];
  if (!supported.includes(ext)) {
    console.error(`[ERROR] 不支持的图片格式: ${ext}。支持的格式: ${supported.join(", ")}`);
    process.exit(1);
  }
}

// ---------- 图片 -> Base64 ----------
function imageToBase64(imagePath) {
  const data = fs.readFileSync(imagePath);
  const ext = path.extname(imagePath).toLowerCase().replace(".", "");
  const mimeMap = {
    png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg",
    gif: "image/gif", bmp: "image/bmp", tiff: "image/tiff",
    tif: "image/tiff", webp: "image/webp",
  };
  const mime = mimeMap[ext] || "image/png";
  return { data: data.toString("base64"), mime };
}

// ---------- 调用 Vision API ----------
async function callVisionAPI(imagePath, backend, model, apiKey, baseUrl, systemPrompt, userPrompt) {
  const config = BACKENDS[backend] || BACKENDS.groq;
  const resolvedApiKey = apiKey || process.env[config.envKey] || "";
  const resolvedModel = model || config.defaultModel;
  const resolvedBaseUrl = baseUrl || config.baseUrl;

  if (!resolvedApiKey) {
    console.error(`[ERROR] 需要 API Key。`);
    console.error(`  方式一：--api-key <key>`);
    console.error(`  方式二：设置环境变量 ${config.envKey}`);
    return { text: "", error: "API Key 未提供" };
  }

  try {
    const { data: base64, mime } = imageToBase64(imagePath);
    const dataUrl = `data:${mime};base64,${base64}`;

    // 检查文件大小（Groq 限制 base64 4MB）
    const sizeMB = Buffer.byteLength(base64, "base64") / (1024 * 1024);
    if (sizeMB > 3.5) {
      console.warn(`  [WARN] 图片较大 (${sizeMB.toFixed(1)}MB)，建议缩小以提高成功率`);
    }

    const urlObj = new URL(resolvedBaseUrl);
    const messages = [];
    if (systemPrompt) {
      messages.push({ role: "system", content: systemPrompt });
    }
    messages.push({
      role: "user",
      content: [
        { type: "text", text: userPrompt },
        { type: "image_url", image_url: { url: dataUrl } },
      ],
    });

    const payload = JSON.stringify({
      model: resolvedModel,
      messages,
      max_tokens: 2048,
    });

    const response = await new Promise((resolve, reject) => {
      const options = {
        hostname: urlObj.hostname,
        port: urlObj.port || 443,
        path: urlObj.pathname.replace(/\/+$/, "") + "/chat/completions",
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${resolvedApiKey}`,
          "Content-Length": Buffer.byteLength(payload),
        },
      };

      const req = https.request(options, (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => resolve(data));
      });
      req.on("error", reject);
      req.write(payload);
      req.end();
    });

    const result = JSON.parse(response);

    if (result.error) {
      const msg = result.error.message || JSON.stringify(result.error);
      console.error(`[ERROR] API 返回错误: ${msg}`);
      if (result.error.code === "rate_limit_exceeded") {
        console.error("  提示：Groq 免费层有频率限制 (~30次/分钟)。稍后再试。");
      }
      return { text: "", error: msg };
    }

    const text = (result.choices?.[0]?.message?.content || "").trim();
    return { text, error: null };
  } catch (err) {
    console.error(`[ERROR] API 调用失败: ${err.message}`);
    return { text: "", error: err.message };
  }
}

// ---------- 文字提取 ----------
async function extractText(imagePath, backend, model, apiKey, baseUrl) {
  console.log(`\n=== 文字提取 (${backend}: ${model || "default"}) ===`);

  const result = await callVisionAPI(
    imagePath, backend, model, apiKey, baseUrl,
    "你是一个专业的文字提取助手。你的任务是精确、完整地提取图片中的所有文字内容。",
    "请提取这张图片中的所有文字内容，保持原文格式和顺序。只输出提取的文字，不要添加任何解释或描述。如果图中没有可识别的文字，请明确说明「未检测到文字」。"
  );

  if (result.text && !result.error) {
    console.log(`\n提取的文字:\n${"-".repeat(40)}`);
    console.log(result.text);
    console.log("-".repeat(40));
  } else if (!result.error) {
    console.log("\n[INFO] 未检测到文字。");
  }

  return result;
}

// ---------- 图片描述 ----------
async function describeImage(imagePath, backend, model, apiKey, baseUrl) {
  const config = BACKENDS[backend] || BACKENDS.groq;
  const resolvedModel = model || config.defaultModel;

  console.log(`\n=== 图片内容描述 (${backend}: ${resolvedModel}) ===`);

  const result = await callVisionAPI(
    imagePath, backend, model, apiKey, baseUrl,
    null,
    "请详细描述这张图片中的内容，包括物体、场景、人物、动作、文字等。"
  );

  if (result.text && !result.error) {
    console.log(`\n描述结果:\n${"-".repeat(40)}`);
    console.log(result.text);
    console.log("-".repeat(40));
  } else if (!result.error) {
    console.log("[INFO] 未返回描述内容。");
  }

  return result;
}

// ---------- 主流程 ----------
async function main() {
  const { imagePath, opts } = parseArgs();

  console.log("=".repeat(50));
  console.log("  Codex 图像识别工具");
  console.log("=".repeat(50));

  validateImage(imagePath);

  const mode = opts.mode.toLowerCase();
  let textResult = null;
  let descResult = null;

  if (mode === "extract-text" || mode === "all") {
    textResult = await extractText(imagePath, opts.backend, opts.model, opts.apiKey, opts.baseUrl);
  }

  if (mode === "describe" || mode === "all") {
    descResult = await describeImage(imagePath, opts.backend, opts.model, opts.apiKey, opts.baseUrl);
  }

  console.log("\n" + "=".repeat(50));

  const output = {
    image: imagePath,
    mode,
  };

  if (mode === "extract-text" || mode === "all") {
    output.text = textResult ? (textResult.text || "") : "";
    output.text_error = textResult ? (textResult.error || null) : null;
  }

  if (mode === "describe" || mode === "all") {
    output.description = {
      text: descResult ? (descResult.text || "") : "",
      error: descResult ? (descResult.error || null) : null,
    };
  }

  console.log("\n--- JSON OUTPUT ---");
  console.log(JSON.stringify(output, null, 2));
}

main().catch((err) => {
  console.error(`[ERROR] 未捕获异常: ${err.message}`);
  process.exit(1);
});
