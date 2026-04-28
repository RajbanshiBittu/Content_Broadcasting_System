import db from '../config/db.config.js';

const Content = {
    create: async (data) => {
        const sql = `INSERT INTO content 
            (title, description, subject, file_path, file_type, file_size, uploaded_by) 
            VALUES (?, ?, ?, ?, ?, ?, ?)`;
        const [result] = await db.execute(sql, [
            data.title, data.description, data.subject, 
            data.file_path, data.file_type, data.file_size, data.uploaded_by
        ]);
        return result.insertId;
    },

    // Used by Principal to see the queue
    getPending: async () => {
        const sql = 'SELECT * FROM content WHERE status = "pending" ORDER BY created_at ASC';
        const [rows] = await db.execute(sql);
        return rows;
    },

    // Used by Principal to Approve/Reject
    updateStatus: async (contentId, status, rejectionReason, principalId) => {
        const sql = `UPDATE content SET 
            status = ?, 
            rejection_reason = ?, 
            approved_by = ?, 
            approved_at = NOW() 
            WHERE id = ?`;
        const [result] = await db.execute(sql, [status, rejectionReason, principalId, contentId]);
        return result.affectedRows > 0;
    },

    // Used by Teacher to see their history
    findByTeacher: async (teacherId) => {
        const sql = 'SELECT * FROM content WHERE uploaded_by = ? ORDER BY created_at DESC';
        const [rows] = await db.execute(sql, [teacherId]);
        return rows;
    },

    // Used by Principal to see ALL content (with filters)
    getAll: async (filters = {}) => {
        let sql = 'SELECT * FROM content WHERE 1=1';
        const params = [];

        if (filters.status) {
            sql += ' AND status = ?';
            params.push(filters.status);
        }

        if (filters.subject) {
            sql += ' AND subject = ?';
            params.push(filters.subject);
        }

        sql += ' ORDER BY created_at DESC';
        const [rows] = await db.execute(sql, params);
        return rows;
    }
};

export default Content;