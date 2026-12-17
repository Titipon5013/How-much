import { resolve } from "node:path";

const rootDir = resolve(import.meta.dir, "..");

const apiProc = Bun.spawn(["bun", "--cwd", "apps/api", "dev"], {
  cwd: rootDir,
  stdout: "inherit",
  stderr: "inherit",
  stdin: "inherit",
});

const webProc = Bun.spawn(["bun", "--cwd", "apps/web", "dev"], {
  cwd: rootDir,
  stdout: "inherit",
  stderr: "inherit",
  stdin: "inherit",
});

const shutdown = () => {
  apiProc.kill();
  webProc.kill();
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

await Promise.race([apiProc.exited, webProc.exited]);
shutdown();
