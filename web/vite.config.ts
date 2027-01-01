import { readFileSync } from "node:fs";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite-plus";

export default defineConfig({
  fmt: { sortImports: {}, sortTailwindcss: { stylesheet: "./src/style.css" } },
  lint: {
    options: { typeCheck: true, typeAware: true },
    plugins: ["typescript", "react", "jsx-a11y", "vitest", "unicorn", "oxc"],
    categories: { correctness: "error" },
    rules: {
      "react/react-in-jsx-scope": "off",
      "typescript/no-unsafe-type-assertion": "error",
      "typescript/no-unsafe-assignment": "error",
      "typescript/no-unsafe-call": "error",
      "typescript/no-unsafe-member-access": "error",
      "typescript/no-unsafe-return": "error",
      "typescript/no-unsafe-argument": "error",
      "typescript/consistent-type-imports": "error",
      "typescript/no-explicit-any": "error",
      "typescript/no-non-null-assertion": "error",
      "typescript/no-floating-promises": "error",
      "typescript/no-misused-promises": "error",
      "typescript/no-unnecessary-type-assertion": "error",
      "react/rules-of-hooks": "error",
      "react/exhaustive-deps": "error",
      "react/jsx-key": "error",
      eqeqeq: "error",
      curly: "error",
      "prefer-const": "error",
    },
  },
  plugins: [react(), tailwindcss()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: "vendor-react", test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/ },
            { name: "vendor-posthog", test: /node_modules[\\/](@posthog|posthog-js)[\\/]/ },
            { name: "vendor", test: /node_modules[\\/]/ },
            { name: "data-workbook-index", test: /workbook-data[\\/]index\.json$/ },
            { name: "data-spending-services", test: /spending[\\/]services\.txt/ },
          ],
        },
      },
    },
  },
  define: {
    __ONS_CSV__: JSON.stringify(
      readFileSync(new URL("../ons_2025_26.csv", import.meta.url), "utf8"),
    ),
  },
});
