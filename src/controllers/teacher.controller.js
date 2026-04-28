import Content from '../models/content.model.js';
import Schedule from '../models/schedule.model.js';
import Slot from '../models/slot.model.js';
import { successResponse, errorResponse } from '../utils/response.handler.js';
import { logError, logInfo } from '../utils/logger.js';


export const uploadContentController = async (req, res) => {
    try {
        // Extract form data
        const { title, subject, duration, start_time, end_time } = req.body;
        const teacherId = req.user.id;
        const file = req.file;

        // Validation
        if (!file) {
            return errorResponse(res, 400, 'File is required');
        }

        // Defensive validation: verify file MIME type in controller
        const allowedImageMimes = ['image/jpeg', 'image/png', 'image/gif'];
        if (!allowedImageMimes.includes(file.mimetype)) {
            return errorResponse(res, 400, 'Only JPG, JPEG, PNG, and GIF files are allowed');
        }

        if (!title || !subject || !duration || !start_time || !end_time) {
            return errorResponse(res, 400, 'Missing required fields: title, subject, duration, start_time, end_time');
        }

        // Validate duration is a number
        const parsedDuration = parseInt(duration, 10);
        if (isNaN(parsedDuration) || parsedDuration <= 0) {
            return errorResponse(res, 400, 'Duration must be a positive number');
        }

        // Validate times
        const startTime = new Date(start_time);
        const endTime = new Date(end_time);
        if (isNaN(startTime.getTime()) || isNaN(endTime.getTime())) {
            return errorResponse(res, 400, 'Invalid start_time or end_time format');
        }

        if (endTime <= startTime) {
            return errorResponse(res, 400, 'end_time must be after start_time');
        }

        // Extract file info
        const fileName = file.filename;
        const fileSize = file.size;
        const fileType = file.mimetype;

        // Insert content
        const contentData = {
            title,
            description: '',
            subject,
            file_path: fileName,
            file_type: fileType,
            file_size: fileSize,
            uploaded_by: teacherId
        };

        const contentId = await Content.create(contentData);

        // Insert schedule
        const slotId = await Slot.findOrCreateBySubject(subject);

        // Convert ISO datetime to MySQL datetime format (YYYY-MM-DD HH:MM:SS)
        const formatForMySQL = (date) => {
            const d = new Date(date);
            return d.toISOString().slice(0, 19).replace('T', ' ');
        };

        const scheduleData = {
            content_id: contentId,
            slot_id: slotId,
            rotation_order: 1,
            duration: parsedDuration,
            start_time: formatForMySQL(start_time),
            end_time: formatForMySQL(end_time)
        };

        await Schedule.create(scheduleData);

        logInfo('Content uploaded successfully', { contentId, teacherId, fileName });

        return successResponse(res, 201, 'Content uploaded successfully', { contentId });

    } catch (error) {
        logError('Upload content error', error);
        return errorResponse(res, 500, 'Internal server error', error.message);
    }
};

export const getMyContentController = async (req, res) => {
    try {
        const teacherId = req.user.id;

        const contents = await Content.findByTeacher(teacherId);

        return successResponse(res, 200, 'Content retrieved successfully', contents);

    } catch (error) {
        logError('Get my content error', error);
        return errorResponse(res, 500, 'Internal server error', error.message);
    }
};
