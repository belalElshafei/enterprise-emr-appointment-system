import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

let isConnected = false;

export const connectDB = async (uri = env.MONGODB_URI) => {
  if (isConnected) {
    return mongoose.connection;
  }

  try {
    const conn = await mongoose.connect(uri, {
      autoIndex: true,
      serverSelectionTimeoutMS: 5000,
    });
    isConnected = true;
    logger.info(`MongoDB connected successfully: ${conn.connection.host}`);
    return conn.connection;
  } catch (error) {
    logger.error(
      `\n❌ MongoDB Connection Error: ${error.message}\n` +
      `   👉 Please ensure MongoDB is running:\n` +
      `      1. With Docker: Run 'docker compose up -d mongodb' or open Docker Desktop\n` +
      `      2. With MongoDB Atlas: Set MONGODB_URI in server/.env\n` +
      `      3. With Local MongoDB: Start the MongoDB Windows service\n`
    );
    process.exit(1);
  }
};

export const disconnectDB = async () => {
  if (isConnected) {
    await mongoose.disconnect();
    isConnected = false;
    logger.info('MongoDB disconnected');
  }
};
