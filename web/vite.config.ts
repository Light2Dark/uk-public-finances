import { readFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite-plus";
export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: {
    __ONS_CSV__: JSON.stringify(
      readFileSync(new URL("../ons_2025_26.csv", import.meta.url), "utf8"),
    ),
  },
});
