import express from 'express';
import { authMiddleware } from '../middlewares/authenticate.middleware.js';
import { authorizeRole } from '../middlewares/authorize.middleware.js';
import validate from '../models/validate.middleware.js';
import approvalValidators from '../validators/approval.validator.js';
import { getAllContentController, getPendingContentController, approveRejectContentController } from '../controllers/principal.controller.js';

const router = express.Router();

// Principal only routes

// Get PENDING content only (approval queue) - MUST be before /principal/content
router.get(
    '/content/pending',
    authMiddleware,
    authorizeRole('principal'),
    getPendingContentController
);

// Get ALL content with optional filters (?status=approved&subject=Math)
router.get(
    '/content',
    authMiddleware,
    authorizeRole('principal'),
    getAllContentController
);

// Approve or Reject content (with rejection_reason required for rejection)
router.patch(
    '/content/:id/status',
    authMiddleware,
    authorizeRole('principal'),
    validate(approvalValidators.review),
    approveRejectContentController
);

export { router as principalRoutes };
