import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { userRoutes } from './src/routes/user.routes.js';
import { teacherRoutes } from './src/routes/teacher.routes.js';
import { principalRoutes } from './src/routes/principal.routes.js';
import { publicRoutes } from './src/routes/public.routes.js';
import { errorHandlerMiddleware } from './src/middlewares/errorHandler.middleware.js';
import { globalLimiter, authLimiter, uploadLimiter, approvalLimiter } from './src/middlewares/rateLimit.middleware.js';


const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const application = express();

// Middleware
application.use(cors());
application.use(express.json());
application.use(express.urlencoded({ extended: true }));

// Apply global rate limiter to all routes
application.use(globalLimiter);

// Serve static files (uploads)
application.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));

// Routes with proper prefixes and route-specific rate limiters
application.use('/api/v1', authLimiter, userRoutes);                 // /register, /login, /logout (strict auth limits)
application.use('/api/v1/teacher', uploadLimiter, teacherRoutes);     // /upload, /content (upload limits)
application.use('/api/v1/principal', approvalLimiter, principalRoutes); // /content/pending, /content/:id/status (approval limits)
application.use('/api/v1', publicRoutes);                              // /content/live, /content/:id/info (public, only global limit)


// Error handling middleware (must be last)
application.use(errorHandlerMiddleware);

export default application;