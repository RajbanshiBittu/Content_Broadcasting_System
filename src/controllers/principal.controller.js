import Content from '../models/content.model.js';
import db from '../config/db.config.js';
import { successResponse, errorResponse } from '../utils/response.handler.js';
import { logError, logInfo } from '../utils/logger.js';

/**
 * Get ALL content (approved, pending, rejected) - used by Principal for full overview
 * Optional query filters: ?status=approved&subject=Math
 */
export const getAllContentController = async (req, res) => {
    try {
        const filters = {};
        
        if (req.query.status) {
            filters.status = req.query.status;
        }
        
        if (req.query.subject) {
            filters.subject = req.query.subject;
        }

        const allContents = await Content.getAll(filters);

        return successResponse(res, 200, 'All content retrieved successfully', allContents);

    } catch (error) {
        logError('Get all content error', error);
        return errorResponse(res, 500, 'Internal server error', error.message);
    }
};

/**
 * Get PENDING content only - used by Principal for approval queue
 */
export const getPendingContentController = async (req, res) => {
    try {
        const pendingContents = await Content.getPending();

        return successResponse(res, 200, 'Pending content retrieved successfully', pendingContents);

    } catch (error) {
        logError('Get pending content error', error);
        return errorResponse(res, 500, 'Internal server error', error.message);
    }
};

/**
 * Approve or Reject content - used by Principal
 * Requirement: Rejection MUST include rejection_reason (min 5 chars)
 */
export const approveRejectContentController = async (req, res) => {
    try {
        const { id } = req.params;
        const { status, rejection_reason } = req.body;
        const principalId = req.user.id;

        // Validation
        if (!id) {
            return errorResponse(res, 400, 'Content ID is required');
        }

        if (!status || !['approved', 'rejected'].includes(status)) {
            return errorResponse(res, 400, 'Status must be either "approved" or "rejected"');
        }

        // Strict requirement: rejection_reason is REQUIRED when rejecting
        if (status === 'rejected' && (!rejection_reason || rejection_reason.length < 5)) {
            return errorResponse(res, 400, 'Rejection reason is required (minimum 5 characters)');
        }

        // Verify content exists
        const [content] = await db.execute(
            'SELECT id FROM content WHERE id = ?',
            [id]
        );

        if (content.length === 0) {
            return errorResponse(res, 404, 'Content not found');
        }

        // Update status with rejection reason (null for approvals)
        const finalRejectionReason = status === 'rejected' ? rejection_reason : null;
        const updated = await Content.updateStatus(id, status, finalRejectionReason, principalId);

        if (!updated) {
            return errorResponse(res, 500, 'Failed to update content status');
        }

        logInfo('Content status updated', { contentId: id, status, principalId, rejection_reason: finalRejectionReason });

        return successResponse(res, 200, 'Status updated successfully');

    } catch (error) {
        logError('Approve/reject content error', error);
        return errorResponse(res, 500, 'Internal server error', error.message);
    }
};
