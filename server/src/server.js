import http from 'http';
import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { initSocket } from './sockets/socket.js';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';

const startServer = async () => {
  try {
    // 1. Connect to Database
    await connectDB();

    // 2. Initialize Express application
    const app = createApp();

    // 3. Create HTTP server
    const httpServer = http.createServer(app);

    // 4. Initialize Socket.IO
    initSocket(httpServer);

    // 5. Start listening
    httpServer.listen(env.PORT, () => {
      logger.info(`🚀 EMR Server running in [${env.NODE_ENV}] mode on port ${env.PORT}`);
      logger.info(`🕒 Clinic Timezone configured: ${env.CLINIC_TIMEZONE}`);
      logger.info(`🌐 Allowed CORS Origin: ${env.CORS_ORIGIN}`);
    });

    // Graceful Shutdown
    const gracefulShutdown = async (signal) => {
      logger.info(`Received ${signal}. Starting graceful shutdown...`);
      httpServer.close(async () => {
        logger.info('HTTP server closed.');
        await disconnectDB();
        logger.info('Process terminated safely.');
        process.exit(0);
      });

      // Force terminate if graceful shutdown hangs
      setTimeout(() => {
        logger.error('Shutdown timed out. Forcing termination.');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));
  } catch (error) {
    logger.error(`Fatal server error: ${error.message}`, { stack: error.stack });
    process.exit(1);
  }
};

startServer();
