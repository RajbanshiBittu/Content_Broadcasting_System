import express from 'express';
import { getLiveContentController, getContentInfoController } from '../controllers/public.controller.js';

const router = express.Router();

/**
 * Public API routes (no authentication required)
 * Used by students to get live content
 */

// Get live content for a teacher's subject
// GET /api/v1/content/live/:teacherId?subject=Math
router.get('/content/live/:teacherId', getLiveContentController);

// Get content metadata
// GET /api/v1/content/:contentId/info
router.get('/content/:contentId/info', getContentInfoController);

export { router as publicRoutes };