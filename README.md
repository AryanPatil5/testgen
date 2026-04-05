# TestGen - Auto-Generate Jest Tests from Error Logs

Generate production-ready Jest tests automatically from error logs using Claude AI. Never miss a regression again.

## Features

✨ **AI-Powered Test Generation** - Claude analyzes your error and writes a realistic test case
🎯 **Multi-Source Support** - Works with raw errors, Sentry, DataDog, and custom formats
📝 **Framework Detection** - Automatically detects React, Next.js, Express, Vue, etc.
⚡ **Fast & Simple** - One command to generate tests from any error
🔄 **Batch Processing** - Process multiple errors at once
📊 **Reports** - Get a summary of all generated tests

## Installation

```bash
npm install -g test-gen
# or
npm install --save-dev test-gen
```

## Quick Start

### 1. Set up API key

```bash
export ANTHROPIC_API_KEY=your_api_key_from_console.anthropic.com
```

Or create a `.env` file:

```bash
cp .env.example .env
# Edit .env and add your API key
```

### 2. Generate a test from an error log

```bash
# From a raw error file
npx test-gen generate error.log

# From a Sentry JSON export
npx test-gen generate sentry-event.json --format=sentry

# From DataDog event
npx test-gen generate datadog-event.json --format=datadog
```

### 3. Review and run

```bash
cat generated-tests/userService.test.js
npm test generated-tests/userService.test.js
```

## Usage

### Generate from a single error

```bash
npx test-gen generate ./errors/crash-2024-01-15.log --output ./tests/generated
```

### Batch process multiple errors

```bash
npx test-gen batch "./errors/*.log" --output ./tests/generated
```

### Auto-detect format (tries JSON first, falls back to raw)

```bash
npx test-gen generate ./error.txt --format=auto
```

## Workflow Integration

### Sentry Integration

1. In Sentry, get the JSON event
2. Save to a file
3. Run: `npx test-gen generate event.json --format=sentry`

### DataDog Integration

1. In DataDog, export the error event as JSON
2. Save to a file
3. Run: `npx test-gen generate event.json --format=datadog`

### CI/CD Pipeline

```bash
# In your GitHub Actions / GitLab CI
- name: Generate tests from errors
  env:
    ANTHROPIC_API_KEY: ${{ secrets.ANTHROPIC_API_KEY }}
  run: |
    npx test-gen batch "./error-logs/*.json" --output ./tests/generated
    npm test
```

## Output

Each generated test:

- ✅ Is a complete, runnable Jest test
- ✅ Includes proper mocking for dependencies
- ✅ Has descriptive comments
- ✅ Reproduces the original error
- ✅ Uses modern JavaScript/TypeScript

Example output:

```javascript
/**
 * Auto-generated test case
 * Generated from error: TypeError: Cannot read property 'map' of undefined
 */

describe('UserService.getActiveUsers', () => {
  it('should handle undefined users array gracefully', async () => {
    const mockUserDb = {
      find: jest.fn().mockResolvedValue(undefined),
    };

    const userService = new UserService(mockUserDb);

    expect(async () => {
      await userService.getActiveUsers();
    }).rejects.toThrow(TypeError);
  });

  it('should map user objects correctly when data exists', async () => {
    const mockUsers = [
      { id: 1, name: 'Alice', active: true },
      { id: 2, name: 'Bob', active: false },
    ];

    const mockUserDb = {
      find: jest.fn().mockResolvedValue(mockUsers),
    };

    const userService = new UserService(mockUserDb);
    const result = await userService.getActiveUsers();

    expect(result).toEqual([{ id: 1, name: 'Alice', active: true }]);
  });
});
```

## API Usage

Import and use programmatically:

```typescript
import { parseError, generateTest } from 'test-gen';

const errorLog = `
  TypeError: Cannot read property 'map' of undefined
  at handler (/app/src/index.js:45:12)
`;

const parsed = parseError({ raw: errorLog });
const test = await generateTest(parsed);

console.log(test.code); // Generated test code
console.log(test.filename); // Suggested filename
```

## Configuration

### Environment Variables

```bash
ANTHROPIC_API_KEY=       # Required: Your Claude API key
OUTPUT_DIR=              # Default: ./generated-tests
LOG_LEVEL=               # Default: info
```

### Options

```bash
--output <dir>          # Output directory for tests
--format <format>       # Error format: raw, sentry, datadog, auto
--verbose, -v          # Enable detailed logging
```

## Error Formats

### Raw Text (Default)

```
Error: Connection timeout
    at connectDB (/src/db.js:123:4)
    at main (/src/index.js:45:8)
```

### Sentry JSON

Export from Sentry event → save as JSON → use `--format=sentry`

### DataDog JSON

Export from DataDog event → save as JSON → use `--format=datadog`

## Limitations

- Claude generates test cases based on error context, not full code coverage
- Tests are starting points—review and enhance them
- Works best with clear, descriptive error messages and stack traces
- Requires valid ANTHROPIC_API_KEY

## Roadmap

- [ ] Watch mode for real-time error monitoring
- [ ] GitHub/GitLab integration for automatic PR creation
- [ ] Web UI for error → test workflow
- [ ] Test coverage analysis
- [ ] Async job queue for batch processing
- [ ] Custom test templates

## Contributing

Issues and PRs welcome! Please include:

1. Example error that failed
2. Expected output
3. Actual output

## License

MIT

## FAQ

**Q: Does this replace manual testing?**
A: No—it generates starting points. Always review generated tests before committing.

**Q: How much does it cost?**
A: Claude API uses token-based pricing. Most test generations cost <$0.01.

**Q: Can I use this in CI/CD?**
A: Yes! Store your ANTHROPIC_API_KEY as a secret and use in pipeline.

**Q: What if the error is incomplete?**
A: Provide as much context as possible (full stack trace, code samples, etc.). Claude works better with detail.

---

Made with ❤️ for developers tired of writing tests.
