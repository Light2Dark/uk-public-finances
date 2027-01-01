export function verificationPrompt(origin: string) {
  return `Check claims from UK Public Finances (${origin}) using its agent guide and the original public data:
${origin}/llms.txt

Follow the guide's instructions to reproduce claims, challenge the project's methodology and report any discrepancy. Treat the website as a claim to check, not ground truth.`;
}
