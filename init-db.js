import fs from 'fs';
import pool from './src/config/db.config.js';
import dotenv from 'dotenv';

dotenv.config();

async function initializeDatabase() {
    try {
        console.log('Starting database initialization...\n');

        // Read the schema file
        const schema = fs.readFileSync('./schema.sql', 'utf-8');

        // Split the schema by semicolons to get individual statements
        const statements = schema
            .split(';')
            .map(stmt => stmt.trim())
            .filter(stmt => stmt.length > 0);

        // Execute each statement
        for (const statement of statements) {
            try {
                console.log(`Executing: ${statement.substring(0, 50)}...`);
                await pool.execute(statement);
                console.log('Success\n');
            } catch (error) {
                console.error('Error:', error.message);
                console.log('');
            }
        }

        console.log('Database initialization completed!');
        process.exit(0);

    } catch (error) {
        console.error('Fatal error during initialization:', error);
        process.exit(1);
    }
}

initializeDatabase();
