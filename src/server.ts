import 'dotenv/config';
import express from 'express';
import sentryRouter from './webhooks/sentry.js';

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json());

app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.path}`);
  next();
});

app.use('/webhooks', sentryRouter);

app.get('/', (req, res) => {
  res.json({
    name: 'TestGen API',
    version: '0.1.0',
    status: 'running',
    endpoints: {
      health: 'GET /webhooks/health',
      sentry: 'POST /webhooks/sentry',
    },
  });
});

app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use((error: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Server error:', error);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(port, () => {
  console.log(`🚀 TestGen server listening on port ${port}`);
  console.log(`📝 POST /webhooks/sentry - Sentry webhook handler`);
  console.log(`🏥 GET /webhooks/health - Health check`);
});
