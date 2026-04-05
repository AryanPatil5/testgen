import Anthropic from '@anthropic-ai/sdk';
import { ParsedError } from './parser.js';

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

interface GeneratedTest {
  code: string;
  filename: string;
  framework: string;
  explanation: string;
}

export async function generateTest(error: ParsedError): Promise<GeneratedTest> {
  const framework = error.framework || 'nodejs';

  if (process.env.MOCK_MODE === 'true') {
    return generateMockTest(error, framework);
  }

  const prompt = buildPrompt(error, framework);

  const message = await client.messages.create({
    model: 'claude-opus-4-20250805',
    max_tokens: 1500,
    messages: [
      {
        role: 'user',
        content: prompt,
      },
    ],
  });

  const responseText =
    message.content[0].type === 'text' ? message.content[0].text : '';

  // Parse the response to extract test code
  const { testCode, explanation } = parseTestResponse(responseText);

  // Generate a filename based on error type
  const filename = generateFilename(error);

  return {
    code: testCode,
    filename,
    framework,
    explanation,
  };
}

/**
 * Generate a mock test for free testing (no API calls)
 */
function generateMockTest(error: ParsedError, framework: string): GeneratedTest {
  const filename = generateFilename(error);

  const testCode = `describe('${error.type} handling', () => {
  it('should handle ${error.type} gracefully', async () => {

    expect(true).toBe(true);
  });

  it('should prevent regression of: ${error.message}', () => {

    expect(true).toBe(true);
  });
});`;

  return {
    code: testCode,
    filename,
    framework,
    explanation: `Mock test for ${error.type} (No API calls made - Free mode)`,
  };
}

/**
 * Build the prompt for Claude
 */
function buildPrompt(error: ParsedError, framework: string): string {
  return `You are a JavaScript testing expert. Generate a Jest test case that reproduces the following error.

Error Type: ${error.type}
Error Message: ${error.message}
Framework: ${framework}
File: ${error.file || 'unknown'}
Line: ${error.line || '?'}

Stack Trace:
${error.stack.slice(0, 5).join('\n')}

Additional Context:
${error.context.slice(0, 1000)}

Requirements:
1. Write a complete, runnable Jest test that reproduces this error
2. Use proper mocking for external dependencies
3. Include descriptive comments explaining what the test does
4. Make assertions that verify the error is thrown
5. Use modern Jest/JavaScript syntax (async/await, arrow functions)
6. Make it realistic - assume real code might trigger this
7. Do NOT use any external files or imports that don't exist
8. Include setup/teardown if needed

Format your response as valid JavaScript code that can be directly pasted into a .test.js file.
Start with \`\`\`javascript and end with \`\`\`.`;
}

/**
 * Parse Claude's response to extract test code
 */
function parseTestResponse(response: string): { testCode: string; explanation: string } {
  // Try to extract code block first
  const codeBlockMatch = response.match(/```(?:javascript|js)?\n([\s\S]*?)\n```/);

  if (codeBlockMatch) {
    const code = codeBlockMatch[1].trim();
    // Rest is explanation
    const explanation = response.replace(codeBlockMatch[0], '').trim();
    return { testCode: code, explanation };
  }

  // If no code block, assume it's all code
  return {
    testCode: response,
    explanation: 'Generated from error context',
  };
}

/**
 * Generate a sensible filename for the test
 */
function generateFilename(error: ParsedError): string {
  // Extract the function/class name from file if possible
  let baseName = error.file ? error.file.split('/').pop()?.replace(/\.(ts|js)$/, '') : 'error';

  // Clean up the name
  baseName = baseName
    ?.toLowerCase()
    .replace(/[^a-z0-9]/g, '-')
    .slice(0, 30) || 'error';

  // Add error type if it's generic
  if (baseName === 'error' || baseName === 'index') {
    const errorType = error.type.toLowerCase().replace('error', '');
    if (errorType) {
      baseName = `${baseName}-${errorType}`;
    }
  }

  return `${baseName}.test.js`;
}

export async function generateTestsBatch(errors: ParsedError[]): Promise<GeneratedTest[]> {
  const results: GeneratedTest[] = [];

  for (const error of errors) {
    try {
      const test = await generateTest(error);
      results.push(test);

      await new Promise((resolve) => setTimeout(resolve, 500));
    } catch (e) {
      console.error(`Failed to generate test for ${error.type}:`, e);
    }
  }

  return results;
}
