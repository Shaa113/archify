import express from 'express';
import cors from 'cors';
import { aiRoutes } from './routes/aiRoutes.js';
import { authRoutes } from './routes/authRoutes.js';

// 1. Initialize the Express application
// We do this in a separate file from server.js so that we can import this `app`
// instance into our test files without actually starting the server on a port.
const app = express();

// 2. Global Middlewares
// Middlewares are functions that run before your route handlers.
// They can modify the request, response, or end the request cycle early.

// Enable CORS (Cross-Origin Resource Sharing)
// This allows our frontend application to make requests to our backend API.
// Without this, the browser would block requests from different origins for security reasons.
app.use(cors());

// Parse incoming JSON payloads
// When a client sends data in the body of a request as JSON, this middleware
// parses it and makes it available on `req.body`.
app.use(express.json());

// 3. Define routes
app.use('/api/ai', aiRoutes);
app.use('/api/auth', authRoutes);

// For now, we will just add a simple health check route.
// A health check endpoint is standard practice. It allows load balancers or
// monitoring tools to verify that our application is up and running.
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'Archify API is running smoothly',
    timestamp: new Date().toISOString()
  });
});

// 4. Export the app instance
export { app };

