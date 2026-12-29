const env = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const { ensureLocalDir, getActiveProvider } = require('./services/storageService');
const { getAiStatus } = require('./services/aiService');
const createApp = require('./app');

const startServer = async () => {
  await ensureLocalDir();
  await connectDB();

  const app = createApp();
  const server = app.listen(env.port, () => {
    const ai = getAiStatus();
    console.log(`DocuVault API running on http://localhost:${env.port} (${env.nodeEnv})`);
    console.log(`Storage provider: ${getActiveProvider()}`);
    console.log(`AI provider: ${ai.provider} (${ai.mode})`);
  });

  const shutdown = async (signal) => {
    console.log(`\nReceived ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
};

startServer().catch((err) => {
  console.error('Failed to start DocuVault server:', err);
  process.exit(1);
});
