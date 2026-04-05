import { promises as fs } from 'fs';
import path from 'path';
import { GeneratedTest } from './generator.js';

async function ensureOutputDir(dir: string): Promise<void> {
  try {
    await fs.mkdir(dir, { recursive: true });
  } catch (e) {

  }
}

export async function saveTest(test: GeneratedTest, outputDir: string): Promise<string> {
  await ensureOutputDir(outputDir);

  const filepath = path.join(outputDir, test.filename);

  let finalPath = filepath;
  let counter = 1;

  try {
    await fs.access(filepath);

    const ext = path.extname(test.filename);
    const base = path.basename(test.filename, ext);
    finalPath = path.join(outputDir, `${base}-${counter}${ext}`);
  } catch {

  }

  const content = `/**
 * Auto-generated test case
 * Generated from error: ${test.explanation}
 */

${test.code}`;

  await fs.writeFile(finalPath, content, 'utf-8');

  return finalPath;
}

export async function saveTests(tests: GeneratedTest[], outputDir: string): Promise<string[]> {
  const results: string[] = [];

  for (const test of tests) {
    const filepath = await saveTest(test, outputDir);
    results.push(filepath);
  }

  return results;
}

export async function generateReport(
  tests: GeneratedTest[],
  outputDir: string,
  duration: number
): Promise<string> {
  const timestamp = new Date().toISOString();
  const report = `# Test Generation Report

Generated: ${timestamp}
Duration: ${duration}ms
Tests Generated: ${tests.length}

## Summary

${tests.map((t) => `- **${t.filename}** (${t.framework})\n  - ${t.explanation}`).join('\n')}

## Next Steps

1. Review each generated test
2. Adjust assertions as needed
3. Run tests: \`npm test\`
4. Commit to your test suite

Generated in ${outputDir}`;

  const reportPath = path.join(outputDir, 'REPORT.md');
  await fs.writeFile(reportPath, report, 'utf-8');

  return report;
}
