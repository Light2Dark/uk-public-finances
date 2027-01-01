import { expect, test } from "vite-plus/test";

import { verificationPrompt } from "./verification";

test("verification prompt is complete without user placeholders", () => {
  const origin = "https://uk-public-finances.light2dark.workers.dev";
  const prompt = verificationPrompt(origin);

  expect(prompt).toContain(`(${origin})`);
  expect(prompt).toContain(`${origin}/llms.txt`);
  expect(prompt).not.toMatch(/\[[^\]]+\]/);
});
