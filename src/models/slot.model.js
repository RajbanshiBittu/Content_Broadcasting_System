import db from '../config/db.config.js';

const Slot = {
    findOrCreateBySubject: async (subject) => {
        // Find if slot exists
        const [existing] = await db.execute('SELECT id FROM content_slots WHERE subject = ?', [subject]);
        if (existing.length > 0) return existing[0].id;

        // Otherwise create it
        const [result] = await db.execute('INSERT INTO content_slots (subject) VALUES (?)', [subject]);
        return result.insertId;
    }
};

export default Slot;