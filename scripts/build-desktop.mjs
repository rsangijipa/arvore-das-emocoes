/** `NEXT_PUBLIC_DESKTOP=1 next build` que funciona igual no Windows, no Mac e no Linux */
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

const next = createRequire(import.meta.url).resolve("next/dist/bin/next");
const { status } = spawnSync(process.execPath, [next, "build"], {
  stdio: "inherit",
  env: { ...process.env, NEXT_PUBLIC_DESKTOP: "1" },
});
process.exit(status ?? 1);
