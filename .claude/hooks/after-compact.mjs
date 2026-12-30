import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

const root = process.env.CLAUDE_PROJECT_DIR;
const changes = execFileSync("git", ["status", "--short"], { cwd: root, encoding: "utf8" });
const roadmap = readFileSync(path.join(root, "docs", "ROADMAP.md"), "utf8");
const phase = roadmap.split("\n").find((line) => line.startsWith("**Current phase:**")) ?? "";

console.log(`The context was just compacted. Re-read any file before relying on its contents.

${phase.trim()}

Uncommitted files:
${changes || "none"}`);
