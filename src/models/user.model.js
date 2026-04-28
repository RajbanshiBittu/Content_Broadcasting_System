import db from '../config/db.config.js';

const User = {
    create: async (name, email, phone, passwordHash, role) => {
        const sql = 'INSERT INTO users (name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)';
        const [result] = await db.execute(sql, [name, email, phone || null, passwordHash, role]);
        return result.insertId;
    },

    findByEmail: async (email) => {
        const sql = 'SELECT * FROM users WHERE email = ?';
        const [rows] = await db.execute(sql, [email]);
        return rows[0];
    },

    findById: async (id) => {
        const sql = 'SELECT id, name, email, role FROM users WHERE id = ?';
        const [rows] = await db.execute(sql, [id]);
        return rows[0];
    }
};

export default User;