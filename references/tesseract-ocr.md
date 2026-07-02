# Tesseract.js OCR 参考文档

## 概述

Tesseract.js 是 Tesseract OCR 引擎的 JavaScript 版本，
可以在浏览器和 Node.js 环境中纯本地运行，无需任何外部依赖或网络连接。

## 安装

tesseract.js 作为 image-recognition skill 的依赖，通过 scripts/install_deps.js 统一安装。

## 基本用法

const Tesseract = require("tesseract.js");

const { data } = await Tesseract.recognize("图片路径", "chi_sim+eng", {
  logger: (m) => console.log(m),
});

data.text          提取的文字
data.confidence    置信度 (0-100)
data.words         单词级结果

## 语言支持

常用语言代码:
  - 简体中文: chi_sim
  - 繁体中文: chi_tra
  - 英文: eng
  - 日文: jpn
  - 韩文: kor
  - 法文: fra
  - 德文: deu
  - 西班牙文: spa
  - 俄文: rus

多语言组合: 用 + 连接，如 chi_sim+eng 表示中英文混合识别。

首次使用某种语言时，tesseract.js 会自动下载对应的语言训练数据。

## 返回数据结构

{
  text: "提取的完整文字",
  confidence: 92.5,       整体置信度 0-100
  words: [
    { text: "hello", bbox: { x0, y0, x1, y1 }, confidence: 95.2 }
  ],
  blocks: [...],          段落区块信息
}

## 性能建议

  - 图片分辨率建议 300 DPI 以上
  - PNG 格式优先（无损）
  - 对于扫描件，用 sharp 库先做二值化和去噪可显著提升效果
  - 超过 2000px 的图片建议先缩放，避免 OOM

预处理示例（sharp）:
  const sharp = require("sharp");
  const preprocessed = await sharp(imagePath)
    .grayscale()
    .normalize()
    .sharpen()
    .png()
    .toBuffer();

## 已知限制

  - 对手写体识别率较低
  - 对艺术字体、倾斜角度大的文字识别不稳定
  - 复杂背景下的文字可能漏识别
  - 首次识别某种语言时需要下载语言包
  - 大文件处理时内存占用较高

## 错误处理

  - Missing language: 语言包未下载，检查语言代码
  - TesseractError: 图片损坏或格式不支持
  - OOM: 图片过大，缩小尺寸再试
