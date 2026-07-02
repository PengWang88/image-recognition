/**
 * install_deps.js — 一键安装 image-recognition skill 的依赖
 *
 * 安装的依赖：
 *   - tesseract.js      (OCR 文字识别引擎，纯本地)
 *   - sharp             (图片预处理，可选，用于优化识别效果)
 *
 * 用法：node install_deps.js
 */

const { execSync } = require("child_process");
const path = require("path");
const fs = require("fs");

const SCRIPTS_DIR = __dirname;
const SKILL_DIR = path.resolve(SCRIPTS_DIR, "..");
const PACKAGE_JSON = path.join(SKILL_DIR, "package.json");
const NODE_MODULES = path.join(SKILL_DIR, "node_modules");

const DEPENDENCIES = {
  tesseract: { name: "tesseract.js", version: "^5.1.1" },
  sharp: { name: "sharp", version: "^0.33.5" },
};

function log(label, msg) {
  console.log(`[${label}] ${msg}`);
}

function ensurePackageJson() {
  if (!fs.existsSync(PACKAGE_JSON)) {
    log("INFO", "创建 package.json...");
    const pkg = {
      name: "image-recognition",
      version: "1.0.0",
      private: true,
      description: "Image recognition skill dependencies for Codex",
      dependencies: {},
    };
    fs.writeFileSync(PACKAGE_JSON, JSON.stringify(pkg, null, 2) + "\n");
  }
}

function install() {
  log("INFO", "正在安装依赖，这可能需要几分钟...\n");

  const deps = Object.values(DEPENDENCIES)
    .map((d) => `${d.name}@${d.version}`)
    .join(" ");

  try {
    execSync(`npm install ${deps} --save`, {
      cwd: SKILL_DIR,
      stdio: "inherit",
    });
    log("OK", "所有依赖安装完成。");
  } catch (err) {
    log("ERROR", `安装失败: ${err.message}`);
    process.exit(1);
  }
}

function main() {
  log("INFO", `Skill 目录: ${SKILL_DIR}`);
  ensurePackageJson();

  if (fs.existsSync(NODE_MODULES)) {
    const installed = fs.readdirSync(NODE_MODULES).filter((n) => n.startsWith("tesseract") || n === "sharp");
    if (installed.length > 0) {
      log("OK", `已检测到部分依赖: ${installed.join(", ")}`);
      log("INFO", "如需强制重装，请删除 node_modules 后重新运行。");
    }
  }

  install();
}

main();
