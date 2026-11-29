import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { aiRoutes } from './routes/aiRoutes.js';
import { authRoutes } from './routes/authRoutes.js';
import { architectureRoutes } from './routes/architectureRoutes.js';
import { simulationRoutes } from './routes/simulationRoutes.js';

const app = express();

// CORS: allow requests from the Vite dev server.
// In production, set FRONTEND_URL to your deployed frontend domain.
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
}));

app.use(express.json());
app.use(cookieParser());

// Routes
app.use('/api/ai', aiRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/architectures', architectureRoutes);
app.use('/api/simulations', simulationRoutes);

// Health check
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'Archify API is running smoothly',
    timestamp: new Date().toISOString()
  });
});

// Global error handler — catches any error thrown or passed to next()
// This prevents stack traces leaking to the client in production.
app.use((err, req, res, _next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    status: 'error',
    message: process.env.NODE_ENV === 'production'
      ? 'An internal server error occurred.'
      : err.message || 'An internal server error occurred.'
  });
});

export { app };
