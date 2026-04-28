import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 5000;
const BASE_URL = `http://localhost:${PORT}`;

// Helper: Make HTTP request
function makeRequest(method, endpoint, data = null, headers = {}) {
    return new Promise((resolve, reject) => {
        const url = new URL(endpoint, BASE_URL);
        const options = {
            hostname: url.hostname,
            port: url.port,
            path: url.pathname + url.search,
            method: method,
            headers: {
                'Content-Type': 'application/json',
                ...headers
            },
            timeout: 10000
        };

        const req = http.request(options, (res) => {
            let body = '';
            res.on('data', chunk => body += chunk);
            res.on('end', () => {
                try {
                    resolve({ status: res.statusCode, data: JSON.parse(body) });
                } catch {
                    resolve({ status: res.statusCode, data: body });
                }
            });
        });

        req.on('error', reject);
        req.on('timeout', () => {
            req.destroy();
            reject(new Error('Request timeout'));
        });

        if (data) req.write(JSON.stringify(data));
        req.end();
    });
}

async function testFileUpload() {
    try {
        console.log('Testing File Upload Endpoint...\n');

        // Step 1: Register and login as teacher
        const timestamp = Date.now();
        const teacherEmail = `teacher_upload_${timestamp}@test.com`;

        console.log('1. Creating teacher account...');
        let response = await makeRequest('POST', '/api/v1/register', {
            name: 'Upload Test Teacher',
            email: teacherEmail,
            phone: '1234567890',
            password: 'Password123',
            role: 'teacher'
        });

        if (response.status !== 201) {
            throw new Error(`Signup failed: ${JSON.stringify(response.data)}`);
        }
        console.log('✅ Teacher created\n');

        // Step 2: Login
        console.log('2. Logging in teacher...');
        response = await makeRequest('POST', '/api/v1/login', {
            email: teacherEmail,
            password: 'Password123'
        });

        if (response.status !== 200) {
            throw new Error(`Login failed: ${JSON.stringify(response.data)}`);
        }

        const token = response.data.token;
        console.log('✅ Teacher logged in\n');

        // Step 3: Test file upload with multipart/form-data
        console.log('3. Attempting file upload...');

        // Create a test file
        const testFilePath = path.join(__dirname, 'test-upload.txt');
        fs.writeFileSync(testFilePath, 'This is a test content file for uploading.');

        const fileContent = fs.readFileSync(testFilePath);
        const boundary = '----WebKitFormBoundary' + Date.now();

        // Build multipart form data manually
        let bodyData = '';
        bodyData += `--${boundary}\r\n`;
        bodyData += `Content-Disposition: form-data; name="title"\r\n\r\n`;
        bodyData += `Test Content Upload\r\n`;

        bodyData += `--${boundary}\r\n`;
        bodyData += `Content-Disposition: form-data; name="subject"\r\n\r\n`;
        bodyData += `Mathematics\r\n`;

        bodyData += `--${boundary}\r\n`;
        bodyData += `Content-Disposition: form-data; name="duration"\r\n\r\n`;
        bodyData += `60\r\n`;

        bodyData += `--${boundary}\r\n`;
        bodyData += `Content-Disposition: form-data; name="start_time"\r\n\r\n`;
        bodyData += `2026-04-26T10:00:00Z\r\n`;

        bodyData += `--${boundary}\r\n`;
        bodyData += `Content-Disposition: form-data; name="end_time"\r\n\r\n`;
        bodyData += `2026-04-26T11:00:00Z\r\n`;

        bodyData += `--${boundary}\r\n`;
        bodyData += `Content-Disposition: form-data; name="file"; filename="test-upload.mp4"\r\n`;
        bodyData += `Content-Type: video/mp4\r\n\r\n`;

        // Combine with file content
        const buffer = Buffer.concat([
            Buffer.from(bodyData),
            fileContent,
            Buffer.from(`\r\n--${boundary}--\r\n`)
        ]);

        // Make multipart upload request
        response = await new Promise((resolve, reject) => {
            const url = new URL('/api/v1/teacher/upload', BASE_URL);
            const options = {
                hostname: url.hostname,
                port: url.port,
                path: url.pathname,
                method: 'POST',
                headers: {
                    'Content-Type': `multipart/form-data; boundary=${boundary}`,
                    'Authorization': `Bearer ${token}`,
                    'Content-Length': buffer.length
                },
                timeout: 10000
            };

            const req = http.request(options, (res) => {
                let body = '';
                res.on('data', chunk => body += chunk);
                res.on('end', () => {
                    try {
                        resolve({ status: res.statusCode, data: JSON.parse(body) });
                    } catch {
                        resolve({ status: res.statusCode, data: body });
                    }
                });
            });

            req.on('error', reject);
            req.on('timeout', () => {
                req.destroy();
                reject(new Error('Upload request timeout'));
            });

            req.write(buffer);
            req.end();
        });

        console.log('Upload Response Status:', response.status);
        console.log('Upload Response:', JSON.stringify(response.data, null, 2));

        if (response.status === 201 && response.data.success) {
            console.log('✅ File upload successful!\n');
            return { success: true, contentId: response.data.data?.contentId };
        } else if (response.status === 400) {
            console.log('❌ Validation error:', response.data);
            return { success: false, error: response.data };
        } else {
            throw new Error(`Upload failed with status ${response.status}`);
        }
    } catch (error) {
        console.error('❌ Test error:', error.message);
        return { success: false, error: error.message };
    }
}

testFileUpload();
