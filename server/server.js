// Entry point: connect to MongoDB first, then start accepting HTTP requests.
import app from './app.js';
import env, { checkRequiredEnv } from './config/env.js';
import { connectDB, disconnectDB, logDbError } from './config/db.js';

async function start() {
  const problems = checkRequiredEnv();
  if (problems.length) {
    problems.forEach((p) => console.error(`[config] ${p} (check server/.env)`));
    process.exit(1);
  }

  try {
    await connectDB();
  } catch (error) {
    logDbError(error);
    console.error('[server] Not starting the API without a database. Fix server/.env, then restart the server.');
    process.exit(1);
  }

  const server = app.listen(env.port, () => {
    console.log(`[server] Shopera API running at http://localhost:${env.port} (${env.nodeEnv})`);
  });

  // Close the HTTP server and the database connection cleanly on Ctrl+C / shutdown.
  const shutdown = (signal) => {
    console.log(`[server] ${signal} received, shutting down...`);
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start();
