/**
 * server.js
 *
 * HTTP + authenticated Socket.IO server entry point.
 */

import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';

import app from './app.js';
import { env } from './config/env.js';
import { allowedOrigins } from './config/corsOptions.js';
import { connectDB, disconnectDB } from './config/database.js';
import { CategoryService } from './modules/categories/category.service.js';
import { verifyAccessToken } from './utils/tokenUtils.js';
import Conversation from './modules/messaging/conversation.model.js';
import User from './modules/users/users.model.js';

const httpServer = createServer(app);

const io = new SocketIOServer(httpServer, {
  cors: {
    origin: allowedOrigins,
    credentials: true,
  },
});

app.locals.io = io;

// Authenticate every Socket.IO connection with JWT access token
io.use((socket, next) => {
  try {
    const token =
      socket.handshake.auth?.token ||
      socket.handshake.headers?.authorization?.replace(/^Bearer\s+/i, '');

    if (!token) {
      return next(new Error('Authentication token required for real-time connection'));
    }

    const decoded = verifyAccessToken(token);
    socket.userId = decoded.userId;
    next();
  } catch {
    next(new Error('Invalid or expired socket authentication token'));
  }
});

io.on('connection', (socket) => {
  // Automatically join ONLY the authenticated user's own room
  socket.join(`user_${socket.userId}`);

  // Verify conversation membership before allowing room subscription
  socket.on('join_conversation', async (conversationId) => {
    try {
      if (!conversationId) return;
      const convo = await Conversation.findById(conversationId).select('participants');
      if (!convo) return;
      const isParticipant = convo.participants.some(
        (p) => p.toString() === socket.userId.toString()
      );
      if (isParticipant) {
        socket.join(`conversation_${conversationId}`);
      }
    } catch {
      // Ignore malformed IDs silently
    }
  });

  socket.on('leave_conversation', (conversationId) => {
    if (conversationId) {
      socket.leave(`conversation_${conversationId}`);
    }
  });
});

async function startServer() {
  await connectDB();

  await CategoryService.seedCategories().catch((err) => {
    console.warn('Could not seed initial categories:', err.message);
  });

  if (env.ADMIN_EMAILS.length > 0) {
    await User.updateMany(
      { email: { $in: env.ADMIN_EMAILS }, isVerified: true, role: { $ne: 'admin' } },
      { $set: { role: 'admin' } }
    ).catch((err) => console.warn('Could not sync ADMIN_EMAILS:', err.message));
  }

  httpServer.listen(env.PORT, () => {
    console.log(`\n🚀 ShareLocal API running`);
    console.log(`   Environment : ${env.NODE_ENV}`);
    console.log(`   Port        : ${env.PORT}`);
    console.log(`   CORS origins: ${allowedOrigins.join(', ')}`);
    console.log(`   Health check: http://localhost:${env.PORT}/health\n`);
    if (env.isProduction && env.CLIENT_URL.includes('localhost')) {
      console.warn('⚠️  CLIENT_URL is still set to localhost in production! Update CLIENT_URL to your live frontend URL.');
    }
  });
}

async function gracefulShutdown(signal) {
  console.log(`\n${signal} received. Shutting down gracefully...`);
  httpServer.close(async () => {
    await disconnectDB();
    console.log('Server closed. Goodbye.');
    process.exit(0);
  });
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason);
  process.exit(1);
});

startServer();
