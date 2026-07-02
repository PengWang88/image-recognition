#!/usr/bin/env node

/**
 * recognize.js — 图像识别核心脚本
 *
 * 功能：
 *   1. OCR 文字识别：从图片/截图/扫描件中提取文字（本地，无需网络）
 *   2. 图片内容描述：识别物体、场景，描述图像内容（需 API Key）
 *
 * 支持的后端：
 *   - groq（默认）：通过 Groq API 调用视觉模型，免费层可用
 *   - openai（备选）：通过 OpenAI Vision API 调用
 *
 * 用法：
 *   node recognize.js <图片路径> [选项]
 *
 * 选项：
 *   --mode ocr|describe|all  识别模式（默认: ocr）
 *   --lang <语言代码>         OCR 语言（默认: chi_sim+eng）
 *   --backend groq|openai     图片描述后端（默认: groq）
 *   --model <模型名>          模型名
 *   --api-key <key>           API Key
 *   --base-url <url>          API 地址（默认由 backend 决定）
 *
 * 示例：
 *   node recognize.js screenshot.png                     # OCR
 *   node recognize.js photo.jpg --mode describe          # Groq 图片描述（需设 GROQ_API_KEY）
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
    mode: "ocr",
    lang: "chi_sim+eng",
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
      case "--lang":
        opts.lang = args[++i];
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
    }
  }

  return { imagePath, opts };
}

function printUsage() {
  console.log(`

用法: node recognize.js <图片路径> [选项]

选项:
  --mode ocr|describe|all  识别模式（默认: ocr）
  --lang <代码>             OCR 语言（默认: chi_sim+eng）
  --backend groq|openai     图片描述后端（默认: groq）
  --model <模型名>          模型名
  --api-key <key>           API Key（也可通过环境变量 GROQ_API_KEY / OPENAI_API_KEY 设置）
  --base-url <url>          API 地址（默认由 backend 决定）
  --help, -h                显示帮助

示例:
  node recognize.js screenshot.png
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

// ---------- OCR ----------
async function performOCR(imagePath, lang) {
  console.log(`\n=== OCR 文字识别 ===`);
  console.log(`语言: ${lang}`);
  console.log(`图片: ${imagePath}\n`);

  let Tesseract;
  try {
    Tesseract = require("tesseract.js");
  } catch {
    console.error("[ERROR] tesseract.js 未安装。请运行: node scripts/install_deps.js");
    process.exit(1);
  }

  try {
    const startTime = Date.now();
    const { data } = await Tesseract.recognize(imagePath, lang, {
      logger: (m) => {
        if (m.status === "recognizing text") {
          process.stdout.write(`\r  进度: ${Math.round(m.progress * 100)}%`);
        }
      },
    });
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

    console.log(`\n  耗时: ${elapsed}s`);
    console.log(`  置信度: ${(data.confidence || 0).toFixed(1)}%`);

    const text = (data.text || "").trim();
    if (text) {
      console.log(`\n提取的文字:\n${"-".repeat(40)}`);
      console.log(text);
      console.log("-".repeat(40));
    } else {
      console.log("\n[INFO] 未检测到文字。");
    }

    return { text, confidence: data.confidence, words: data.words || [] };
  } catch (err) {
    console.error(`[ERROR] OCR 识别失败: ${err.message}`);
    return { text: "", confidence: 0, words: [], error: err.message };
  }
}

// ---------- 图片描述（通用，兼容 OpenAI 格式的后端）----------
async function describeImage(imagePath, backend, model, apiKey, baseUrl) {
  const config = BACKENDS[backend] || BACKENDS.groq;
  const resolvedApiKey = apiKey || process.env[config.envKey] || "";
  const resolvedModel = model || config.defaultModel;
  const resolvedBaseUrl = baseUrl || config.baseUrl;

  console.log(`\n=== 图片内容描述 (${backend}: ${resolvedModel}) ===`);

  if (!resolvedApiKey) {
    console.error(`[ERROR] 需要 API Key。`);
    console.error(`  方式一：--api-key <key>`);
    console.error(`  方式二：设置环境变量 ${config.envKey}`);
    return { description: "", error: "API Key 未提供" };
  }

  try {
    const { data: base64, mime } = imageToBase64(imagePath);
    const dataUrl = `data:${mime};base64,${base64}`;

    // 检查文件大小（Groq 限制 base64 4MB，URL 20MB）
    const sizeMB = Buffer.byteLength(base64, "base64") / (1024 * 1024);
    if (sizeMB > 3.5) {
      console.warn(`  [WARN] 图片较大 (${sizeMB.toFixed(1)}MB)，建议缩小以提高成功率`);
    }

    const urlObj = new URL(resolvedBaseUrl);
    const payload = JSON.stringify({
      model: resolvedModel,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: "请详细描述这张图片中的内容，包括物体、场景、人物、动作、文字等。" },
            { type: "image_url", image_url: { url: dataUrl } },
          ],
        },
      ],
      max_tokens: 1024,
    });

    const response = await new Promise((resolve, reject) => {
      const options = {
        hostname: urlObj.hostname,
        port: urlObj.port || 443,
        path: urlObj.pathname.endsWith("/") ? urlObj.pathname + "chat/completions" : urlObj.pathname + "/chat/completions",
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
      return { description: "", error: msg };
    }

    const description = (result.choices?.[0]?.message?.content || "").trim();
    if (description) {
      console.log(`\n描述结果:\n${"-".repeat(40)}`);
      console.log(description);
      console.log("-".repeat(40));
    } else {
      console.log("[INFO] 未返回描述内容。");
    }

    return { description };
  } catch (err) {
    console.error(`[ERROR] API 调用失败: ${err.message}`);
    return { description: "", error: err.message };
  }
}

// ---------- 主流程 ----------
async function main() {
  const { imagePath, opts } = parseArgs();

  console.log("=".repeat(50));
  console.log("  Codex 图像识别工具");
  console.log("=".repeat(50));

  validateImage(imagePath);

  const mode = opts.mode.toLowerCase();
  const results = {};

  if (mode === "ocr" || mode === "all") {
    results.ocr = await performOCR(imagePath, opts.lang);
  }

  if (mode === "describe" || mode === "all") {
    results.description = await describeImage(
      imagePath, opts.backend, opts.model, opts.apiKey, opts.baseUrl
    );
  }

  console.log("\n" + "=".repeat(50));

  const output = {
    image: imagePath,
    mode,
    ocr: results.ocr
      ? { text: results.ocr.text, confidence: results.ocr.confidence, error: results.ocr.error || null }
      : null,
    description: results.description
      ? { text: results.description.description, error: results.description.error || null }
      : null,
  };

  console.log("\n--- JSON OUTPUT ---");
  console.log(JSON.stringify(output, null, 2));
}

main().catch((err) => {
  console.error(`[ERROR] 未捕获异常: ${err.message}`);
  process.exit(1);
});
