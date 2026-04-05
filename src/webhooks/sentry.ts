import express, { Request, Response } from 'express';
import { generateTest } from './generator.js';
import { parseSentryError } from './parser.js';
import { saveTest } from './writer.js';
import path from 'path';

const router = express.Router();

router.post('/sentry', async (req: Request, res: Response) => {
  try {
    const event = req.body;

    if (!event.exception && !event.error && !event.message) {
      return res.status(400).json({ error: 'Invalid Sentry event' });
    }

    console.log(`📨 Received Sentry event: ${event.title || event.message}`);

    const parsedError = parseSentryError(event);

    console.log(`🔄 Generating test for ${parsedError.type}...`);

    const test = await generateTest(parsedError);

    const outputDir = process.env.OUTPUT_DIR || './generated-tests/sentry';
    const filepath = await saveTest(test, outputDir);

    console.log(`✅ Test saved: ${filepath}`);

    return res.status(200).json({
      success: true,
      filename: path.basename(filepath),
      message: `Test generated for ${parsedError.type}`,
    });
  } catch (error) {
    console.error('❌ Webhook error:', error);
    return res.status(500).json({
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

router.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({ status: 'ok', service: 'testgen-webhooks' });
});

export default router;
