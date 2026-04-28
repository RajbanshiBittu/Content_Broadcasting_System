import db from '../config/db.config.js';

const Schedule = {
    create: async (data) => {
        const sql = `INSERT INTO content_schedule 
            (content_id, slot_id, rotation_order, duration, start_time, end_time) 
            VALUES (?, ?, ?, ?, ?, ?)`;
        const [result] = await db.execute(sql, [
            data.content_id, data.slot_id, data.rotation_order, 
            data.duration, data.start_time, data.end_time
        ]);
        return result.insertId;
    },

    // The query for the Live API
    getActiveSchedulesByTeacher: async (teacherId, subject) => {
        const sql = `
            SELECT cs.*, c.file_path, c.title, c.subject 
            FROM content_schedule cs
            JOIN content c ON cs.content_id = c.id
            JOIN content_slots s ON cs.slot_id = s.id
            WHERE c.uploaded_by = ? 
            AND c.status = 'approved'
            AND s.subject = ?
            AND NOW() BETWEEN cs.start_time AND cs.end_time
            ORDER BY cs.rotation_order ASC
        `;
        const [rows] = await db.execute(sql, [teacherId, subject]);
        return rows;
    }
};

export default Schedule;