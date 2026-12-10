/**
 * config/database.js
 *
 * MongoDB connection using Mongoose.
 *
 * Centralizes connection logic, connection monitoring, and helpful
 * diagnostic messages for local vs Atlas MongoDB instances.
 */

import mongoose from 'mongoose';
import { env } from './env.js';

export async function connectDB() {
  try {
    const conn = await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 10000, // Allow up to 10s for cold starts / Atlas failover
      socketTimeoutMS: 45000,          // Close idle sockets after 45s
    });

    console.log(`✅ MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);

    // Event listeners for connection lifecycle
    mongoose.connection.on('disconnected', () => {
      console.warn('⚠️  MongoDB disconnected');
    });

    mongoose.connection.on('reconnected', () => {
      console.log('✅ MongoDB reconnected');
    });

    return conn;
  } catch (error) {
    console.error('\n❌ MongoDB connection failed:', error.message);
    console.error('\n🔍 Connection Troubleshooting Tips:');
    if (env.MONGODB_URI.includes('localhost') || env.MONGODB_URI.includes('127.0.0.1')) {
      console.error('  - You are connecting to a local MongoDB instance.');
      console.error('  - Make sure the MongoDB service is running (e.g., run `mongod` or start MongoDB in Windows Services).');
    } else {
      console.error('  - You are connecting to a remote MongoDB instance (e.g., MongoDB Atlas).');
      console.error('  - Check your username, password, and database name in MONGODB_URI.');
      console.error('  - Verify that your IP address is whitelisted in MongoDB Atlas Network Access (0.0.0.0/0 for testing).');
    }
    console.error('\n');
    throw error;
  }
}

/**
 * Gracefully closes the MongoDB connection.
 * Called when the server process receives SIGTERM or SIGINT.
 */
export async function disconnectDB() {
  await mongoose.connection.close();
  console.log('MongoDB connection closed.');
}
