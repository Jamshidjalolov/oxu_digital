const { spawnSync } = require("node:child_process");
const path = require("node:path");
const fs = require("node:fs");
const mode = process.argv[2];
const projects =
  mode === "build"
    ? ["oxu-web"]
    : ["oxu-server", "oxu-web", "oxu-mobile", "oxu-bot"];
if (!["test", "install", "build"].includes(mode))
  throw new Error("Use install, test or build");
const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";
const webDirectory = path.resolve(__dirname, "..", "oxu-web");
const viteCommand = process.platform === "win32" ? "vite.cmd" : "vite";
const viteLauncher = path.join(webDirectory, "node_modules", ".bin", viteCommand);
if (mode === "build" && (process.env.VERCEL === "1" || !fs.existsSync(viteLauncher))) {
  console.log("[oxu-web] installing build dependencies");
  const install = spawnSync(npmCommand, ["ci", "--include=dev"], {
    cwd: webDirectory,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (install.error) console.error(install.error.message);
  if (install.status !== 0) process.exit(install.status || 1);
}
for (const project of projects) {
  console.log(`\n[${project}] ${mode}`);
  const args = mode === "build" ? ["run", "build"] : [mode];
  const result = spawnSync(
    npmCommand,
    args,
    {
      cwd: path.resolve(__dirname, "..", project),
      stdio: "inherit",
      shell: process.platform === "win32",
    },
  );
  if (result.error) console.error(result.error.message);
  if (result.status !== 0) process.exit(result.status || 1);
}
