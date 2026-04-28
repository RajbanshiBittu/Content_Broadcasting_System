import db from '../config/db.config.js';

export const getRotationService = {
    /**
     * Get current live content based on rotation logic
     * CurrentOffset = (MinutesSinceAnchor % TotalDuration)
     */
    getLiveContent: async (teacherId, subject) => {
        try {
            // Get all approved, active content schedules
            const sql = `
                SELECT 
                    cs.id,
                    cs.content_id,
                    cs.duration,
                    cs.start_time,
                    cs.end_time,
                    cs.rotation_order,
                    c.title,
                    c.file_path,
                    c.subject,
                    c.uploaded_by
                FROM content_schedule cs
                JOIN content c ON cs.content_id = c.id
                WHERE c.uploaded_by = ?
                AND c.status = 'approved'
                AND c.subject = ?
                AND NOW() BETWEEN cs.start_time AND cs.end_time
                ORDER BY cs.start_time ASC, cs.rotation_order ASC
            `;

            const [schedules] = await db.execute(sql, [teacherId, subject]);

            if (schedules.length === 0) {
                return null; // No content available
            }

            // Find anchor (earliest start_time)
            const anchorTime = new Date(schedules[0].start_time);
            const currentTime = new Date();

            // Calculate minutes since anchor
            const minutesSinceAnchor = Math.floor((currentTime - anchorTime) / (1000 * 60));

            // Calculate total duration
            const totalDuration = schedules.reduce((sum, schedule) => sum + schedule.duration, 0);

            // Calculate current offset
            const currentOffset = minutesSinceAnchor % totalDuration;

            // Find which content is playing based on offset
            let accumulatedDuration = 0;
            let currentContent = null;

            for (const schedule of schedules) {
                if (currentOffset >= accumulatedDuration && currentOffset < accumulatedDuration + schedule.duration) {
                    currentContent = schedule;
                    break;
                }
                accumulatedDuration += schedule.duration;
            }

            if (!currentContent) {
                return null;
            }

            // Return the live content
            return {
                id: currentContent.content_id,
                title: currentContent.title,
                file_url: `/uploads/${currentContent.file_path}`,
                duration: currentContent.duration,
                subject: currentContent.subject
            };

        } catch (error) {
            console.error('Rotation service error:', error.message);
            throw error;
        }
    }
};
