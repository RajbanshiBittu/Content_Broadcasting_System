import express from 'express';
import { authMiddleware } from '../middlewares/authenticate.middleware.js';
import { authorizeRole } from '../middlewares/authorize.middleware.js';
import { uploadMiddleware, handleUploadError } from '../middlewares/upload.middleware.js';
import validate from '../models/validate.middleware.js';
import contentValidators from '../validators/content.validator.js';
import { uploadContentController, getMyContentController } from '../controllers/teacher.controller.js';

const router = express.Router();

// Teacher only routes
router.post(
    '/upload',
    authMiddleware,
    authorizeRole('teacher'),
    uploadMiddleware.single('file'),
    handleUploadError,
    validate(contentValidators.upload),
    uploadContentController
);

router.get(
    '/content',
    authMiddleware,
    authorizeRole('teacher'),
    getMyContentController
);

export { router as teacherRoutes };
