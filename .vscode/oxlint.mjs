import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL("../web/", import.meta.url)));
process.argv.splice(2, 0, "lint");
await import("../web/node_modules/vite-plus/bin/vp");
