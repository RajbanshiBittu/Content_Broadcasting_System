import { getRotationService } from '../services/rotation.services.js';
import db from '../config/db.config.js';
import { successResponse, errorResponse } from '../utils/response.handler.js';
import { logError, logInfo } from '../utils/logger.js';

/**
 * Get live content based on rotation logic
 * 
 * GET /content/live/:teacherId?subject=X
 * 
 * Returns ONE approved item that is currently within its start_time and end_time
 * Uses rotation math: (MinutesSinceFirstItem % TotalSubjectDuration)
 * 
 * Edge cases:
 * - No approved/live content: 200 OK with { "message": "No content available" }
 * - Invalid subject: return empty response or no content message
 */
export const getLiveContentController = async (req, res) => {
    try {
        const { teacherId } = req.params;
        const { subject } = req.query;

        // Validation
        if (!teacherId) {
            return errorResponse(res, 400, 'Teacher ID is required');
        }

        if (!subject) {
            return errorResponse(res, 400, 'Subject query parameter is required');
        }

        // Get the live content using rotation service
        const liveContent = await getRotationService.getLiveContent(teacherId, subject);

        // Edge case: No approved/live content available
        if (!liveContent) {
            return successResponse(res, 200, 'No content available', null);
        }

        return successResponse(res, 200, 'Live content retrieved successfully', liveContent);

    } catch (error) {
        logError(`Get live content error: ${error.message}`);
        
        // Don't expose internal errors to students - just return no content
        return successResponse(res, 200, 'No content available', null);
    }
};

/**
 * Get content info (metadata) for a specific content item
 * Used by students to get additional info about the current content
 */
export const getContentInfoController = async (req, res) => {
    try {
        const { contentId } = req.params;

        if (!contentId) {
            return errorResponse(res, 400, 'Content ID is required');
        }

        const sql = `
            SELECT id, title, description, subject, TIMESTAMPDIFF(MINUTE, start_time, end_time) AS duration, status
            FROM content 
                WHERE id = ? AND status = 'approved'
        `;
        // const sql = `
        //     SELECT id, title, description, subject, duration, status 
        //     FROM content 
        //     WHERE id = ? AND status = 'approved'
        // `;

        const [rows] = await db.execute(sql, [contentId]);

        if (rows.length === 0) {
            return errorResponse(res, 404, 'Content not found');
        }

        return successResponse(res, 200, 'Content info retrieved successfully', rows[0]);

    } catch(error){
        console.error("🔥 FULL ERROR OBJECT:", error);
        console.error("🔥 ERROR STACK:", error?.stack);

        return res.status(500).json({
        success: false,
        message: error?.message || "Unknown error"
    });
    }
};