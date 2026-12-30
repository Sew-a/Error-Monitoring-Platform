import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const { tool_input } = JSON.parse(readFileSync(0, "utf8"));
const root = process.env.CLAUDE_PROJECT_DIR;
const file = path.resolve(tool_input.file_path);
const relative = path.relative(root, file).replaceAll("\\", "/");

if (!/^apps\/dashboard\/src\/.+\.tsx$/.test(relative)) process.exit(0);

const prettier = path.join(root, "node_modules", "prettier", "bin", "prettier.cjs");

if (!existsSync(prettier)) {
  console.error("Prettier is not installed. Run: pnpm add -D -w prettier");
  process.exit(1);
}

execFileSync(process.execPath, [prettier, "--write", file], { cwd: root, stdio: "inherit" });
