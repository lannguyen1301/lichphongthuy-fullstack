#!/usr/bin/env node
const fs = require("node:fs");
const path = require("node:path");
const aiService = require("#services/ai/ai.service.js");

function parseCliArgs(argv = []) {
  const result = {
    date: "",
    topic: "",
    provider: "",
    model: "",
    out: "",
    json: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = String(argv[i] || "").trim();
    if (!arg) continue;

    if (arg === "--help" || arg === "-h") {
      result.help = true;
      continue;
    }
    if (arg === "--json") {
      result.json = true;
      continue;
    }

    const eqIdx = arg.indexOf("=");
    if (arg.startsWith("--") && eqIdx !== -1) {
      const key = arg.slice(2, eqIdx);
      const val = arg.slice(eqIdx + 1).trim();
      if (key in result && typeof result[key] === "string") {
        result[key] = val;
      }
      continue;
    }

    if (arg.startsWith("--")) {
      const key = arg.slice(2);
      const nextVal = argv[i + 1];
      if (key in result && typeof result[key] === "string" && nextVal && !String(nextVal).startsWith("--")) {
        result[key] = String(nextVal).trim();
        i += 1;
      }
    }
  }

  return result;
}

function buildHelpText() {
  return [
    "Lịch Phong Thủy v2 — CLI Tạo nội dung Tri ân Lịch sử & Luận giải chuẩn cấu trúc (Mục 4.1)",
    "",
    "Cách dùng:",
    "  npm run ai:tribute -- [--date=YYYY-MM-DD] [--topic=\"...\"] [--provider=ollama|gemini|openrouter|mock] [--model=...] [--json] [--out=filepath]",
    "",
    "Ví dụ:",
    "  npm run ai:tribute -- --date=2026-04-26 --provider=ollama",
    "  npm run ai:tribute -- --date=2026-09-02 --provider=gemini --json",
    "",
  ].join("\n");
}

async function runTributeCli(argv = process.argv.slice(2), io = {}) {
  const writeStdout = io.writeStdout || ((text) => process.stdout.write(text));
  const writeStderr = io.writeStderr || ((text) => process.stderr.write(text));

  try {
    const args = parseCliArgs(argv);
    if (args.help) {
      writeStdout(buildHelpText());
      return { exitCode: 0 };
    }

    const providerOptions = {};
    if (args.provider) providerOptions.provider = args.provider;
    if (args.model) providerOptions.model = args.model;

    const generated = await aiService.generateHistoricalTribute({
      date: args.date || undefined,
      topic: args.topic || "",
      providerOptions,
    });

    const formattedOutput = args.json
      ? JSON.stringify(generated, null, 2) + "\n"
      : generated.markdown;

    if (args.out) {
      const targetPath = path.resolve(process.cwd(), args.out);
      fs.mkdirSync(path.dirname(targetPath), { recursive: true });
      fs.writeFileSync(targetPath, formattedOutput, "utf8");
    }

    writeStdout(formattedOutput);
    return { exitCode: 0, data: generated };
  } catch (err) {
    writeStderr(`[ai:tribute ERROR] ${err?.message || String(err)}\n`);
    return { exitCode: 1, error: err };
  }
}

if (require.main === module) {
  runTributeCli().then(({ exitCode }) => {
    process.exitCode = exitCode;
  });
}

module.exports = {
  parseCliArgs,
  runTributeCli,
};
