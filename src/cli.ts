import 'dotenv/config';
import yargs from 'yargs';
import { hideBin } from 'yargs/helpers';
import chalk from 'chalk';
import { promises as fs } from 'fs';
import path from 'path';
import { parseError, parseSentryError, parseDataDogError, ErrorLogInput } from './parser.js';
import { generateTest, generateTestsBatch } from './generator.js';
import { saveTest, saveTests, generateReport } from './writer.js';

const outputDir = process.env.OUTPUT_DIR || './generated-tests';

async function main() {
  const argv = await yargs(hideBin(process.argv))
    .command(
      'generate <file>',
      'Generate tests from an error log file',
      (yargs) =>
        yargs
          .positional('file', {
            describe: 'Path to error log file (JSON or raw text)',
            type: 'string',
          })
          .option('format', {
            describe: 'Error log format',
            choices: ['raw', 'sentry', 'datadog', 'auto'],
            default: 'auto',
          })
          .option('output', {
            describe: 'Output directory for generated tests',
            default: outputDir,
          }),
      handleGenerate
    )
    .command(
      'watch <dir>',
      'Watch a directory for error log files',
      (yargs) =>
        yargs
          .positional('dir', {
            describe: 'Directory to watch for error logs',
            type: 'string',
          })
          .option('output', {
            describe: 'Output directory for generated tests',
            default: outputDir,
          })
          .option('pattern', {
            describe: 'File pattern to match',
            default: '*.log',
          }),
      handleWatch
    )
    .command(
      'batch <glob>',
      'Generate tests from multiple error files',
      (yargs) =>
        yargs
          .positional('glob', {
            describe: 'Glob pattern for error files',
            type: 'string',
          })
          .option('output', {
            describe: 'Output directory for generated tests',
            default: outputDir,
          }),
      handleBatch
    )
    .option('verbose', {
      alias: 'v',
      describe: 'Enable verbose logging',
      type: 'boolean',
      default: false,
    })
    .demandCommand(1, 'Please specify a command')
    .help()
    .parse();

  return argv;
}

async function handleGenerate(argv: any) {
  console.log(chalk.blue('📝 Test Generation'));
  console.log(chalk.gray(`Reading: ${argv.file}`));

  try {

    const content = await fs.readFile(argv.file, 'utf-8');

    let parsedError;

    if (argv.format === 'auto') {
      try {
        const parsed = JSON.parse(content);

        if (parsed.exception || parsed.error?.values) {
          parsedError = parseSentryError(parsed);
        } else if (parsed.error) {
          parsedError = parseDataDogError(parsed);
        } else {
          parsedError = parseError({ raw: content });
        }
      } catch {
        parsedError = parseError({ raw: content });
      }
    } else if (argv.format === 'sentry') {
      const parsed = JSON.parse(content);
      parsedError = parseSentryError(parsed);
    } else if (argv.format === 'datadog') {
      const parsed = JSON.parse(content);
      parsedError = parseDataDogError(parsed);
    } else {
      parsedError = parseError({ raw: content });
    }

    console.log(chalk.yellow(`Error Type: ${parsedError.type}`));
    console.log(chalk.yellow(`Message: ${parsedError.message}`));
    console.log(chalk.yellow(`Framework: ${parsedError.framework || 'unknown'}`));

    console.log(chalk.blue('\n⏳ Generating test with Claude...\n'));
    const test = await generateTest(parsedError);

    const filepath = await saveTest(test, argv.output);

    console.log(chalk.green(`✅ Test generated: ${filepath}`));
    console.log(chalk.gray(`\nExplanation: ${test.explanation}`));
    console.log(chalk.gray(`\nPreview:\n${test.code.split('\n').slice(0, 10).join('\n')}...\n`));
  } catch (error) {
    console.error(chalk.red(`❌ Error: ${error instanceof Error ? error.message : String(error)}`));
    process.exit(1);
  }
}

async function handleBatch(argv: any) {
  console.log(chalk.blue('📚 Batch Test Generation'));

  try {

    const pattern = argv.glob;
    const files = await fs.readdir(pattern.split('/')[0] || '.');

    const errorFiles = files.filter((f) => pattern.includes('*') || f.includes(pattern));

    console.log(chalk.yellow(`Found ${errorFiles.length} files to process\n`));

    const errors = [];

    for (const file of errorFiles) {
      const filepath = path.join(pattern.split('/')[0] || '.', file);
      try {
        const content = await fs.readFile(filepath, 'utf-8');
        errors.push(
          parseError({
            raw: content,
            source: 'file',
          })
        );
      } catch (e) {
        console.warn(chalk.yellow(`⚠️  Skipped ${filepath}`));
      }
    }

    if (errors.length === 0) {
      console.log(chalk.yellow('No error files found'));
      return;
    }

    console.log(chalk.blue(`\n⏳ Generating ${errors.length} tests...\n`));

    const startTime = Date.now();
    const tests = await generateTestsBatch(errors);
    const duration = Date.now() - startTime;

    const filepaths = await saveTests(tests, argv.output);

    console.log(chalk.green(`✅ Generated ${filepaths.length} tests in ${duration}ms\n`));

    for (const fp of filepaths) {
      console.log(chalk.gray(`   ${fp}`));
    }

    await generateReport(tests, argv.output, duration);
    console.log(chalk.blue('\n📄 Report saved to REPORT.md\n'));
  } catch (error) {
    console.error(chalk.red(`❌ Error: ${error instanceof Error ? error.message : String(error)}`));
    process.exit(1);
  }
}

async function handleWatch(argv: any) {
  console.log(chalk.blue(`👀 Watching ${argv.dir} for error logs...`));
  console.log(chalk.gray('Press Ctrl+C to stop\n'));

  console.log(chalk.yellow('Watch mode coming in v0.2.0'));
}

main().catch((error) => {
  console.error(chalk.red(`Fatal error: ${error.message}`));
  process.exit(1);
});
