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

// Helper: Upload file with multipart
function uploadFile(token, title, subject) {
    return new Promise((resolve, reject) => {
        const boundary = '----WebKitFormBoundary' + Date.now();
        const testFilePath = path.join(__dirname, 'test-video.mp4');
        const fileContent = Buffer.from('FAKE MP4 CONTENT FOR TESTING');

        let bodyData = '';
        bodyData += `--${boundary}\r\n`;
        bodyData += `Content-Disposition: form-data; name="title"\r\n\r\n`;
        bodyData += `${title}\r\n`;

        bodyData += `--${boundary}\r\n`;
        bodyData += `Content-Disposition: form-data; name="subject"\r\n\r\n`;
        bodyData += `${subject}\r\n`;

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
        bodyData += `Content-Disposition: form-data; name="file"; filename="test.mp4"\r\n`;
        bodyData += `Content-Type: video/mp4\r\n\r\n`;

        const buffer = Buffer.concat([
            Buffer.from(bodyData),
            fileContent,
            Buffer.from(`\r\n--${boundary}--\r\n`)
        ]);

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
            reject(new Error('Upload timeout'));
        });

        req.write(buffer);
        req.end();
    });
}

async function testApprovalWorkflow() {
    try {
        console.log('Testing Content Approval Workflow...\n');

        const timestamp = Date.now();
        const teacherEmail = `teacher_approval_${timestamp}@test.com`;
        const principalEmail = `principal_approval_${timestamp}@test.com`;

        // 1. Create teacher account
        console.log('1. Creating teacher account...');
        let response = await makeRequest('POST', '/api/v1/register', {
            name: 'Approval Test Teacher',
            email: teacherEmail,
            phone: '1234567890',
            password: 'Password123',
            role: 'teacher'
        });
        if (response.status !== 201) throw new Error(`Teacher creation failed`);
        console.log('✅ Teacher created\n');

        // 2. Create principal account
        console.log('2. Creating principal account...');
        response = await makeRequest('POST', '/api/v1/register', {
            name: 'Approval Test Principal',
            email: principalEmail,
            phone: '9876543210',
            password: 'Password123',
            role: 'principal'
        });
        if (response.status !== 201) throw new Error(`Principal creation failed`);
        console.log('✅ Principal created\n');

        // 3. Login teacher
        console.log('3. Logging in teacher...');
        response = await makeRequest('POST', '/api/v1/login', {
            email: teacherEmail,
            password: 'Password123'
        });
        if (response.status !== 200) throw new Error(`Teacher login failed`);
        const teacherToken = response.data.token;
        console.log('✅ Teacher logged in\n');

        // 4. Login principal
        console.log('4. Logging in principal...');
        response = await makeRequest('POST', '/api/v1/login', {
            email: principalEmail,
            password: 'Password123'
        });
        if (response.status !== 200) throw new Error(`Principal login failed`);
        const principalToken = response.data.token;
        console.log('✅ Principal logged in\n');

        // 5. Teacher uploads content
        console.log('5. Teacher uploading content...');
        response = await uploadFile(teacherToken, 'Approval Test Video', 'Science');
        if (response.status !== 201) throw new Error(`Upload failed: ${JSON.stringify(response.data)}`);
        const contentId = response.data.data.contentId;
        console.log(`✅ Content uploaded with ID: ${contentId}\n`);

        // 6. Principal views pending content
        console.log('6. Principal viewing pending content...');
        response = await makeRequest('GET', '/api/v1/principal/content/pending', null, {
            'Authorization': `Bearer ${principalToken}`
        });
        if (response.status !== 200) throw new Error(`Failed to get pending content`);
        console.log(`✅ Found ${response.data.data.length} pending items\n`);

        // 7. Principal approves content
        console.log(`7. Principal approving content ID: ${contentId}...`);
        response = await makeRequest('PATCH', `/api/v1/principal/content/${contentId}/status`, 
            { status: 'approved' },
            { 'Authorization': `Bearer ${principalToken}` }
        );
        if (response.status !== 200) throw new Error(`Approval failed: ${JSON.stringify(response.data)}`);
        console.log('✅ Content approved\n');

        // 8. Upload another content and reject it
        console.log('8. Teacher uploading another content for rejection test...');
        response = await uploadFile(teacherToken, 'Rejection Test Video', 'History');
        if (response.status !== 201) throw new Error(`Second upload failed`);
        const contentId2 = response.data.data.contentId;
        console.log(`✅ Content uploaded with ID: ${contentId2}\n`);

        // 9. Principal rejects content
        console.log(`9. Principal rejecting content ID: ${contentId2}...`);
        response = await makeRequest('PATCH', `/api/v1/principal/content/${contentId2}/status`, 
            { status: 'rejected', rejection_reason: 'Poor video quality' },
            { 'Authorization': `Bearer ${principalToken}` }
        );
        if (response.status !== 200) throw new Error(`Rejection failed: ${JSON.stringify(response.data)}`);
        console.log('✅ Content rejected\n');

        console.log('✅ ALL APPROVAL WORKFLOW TESTS PASSED!');
        return true;

    } catch (error) {
        console.error('❌ Test error:', error.message);
        return false;
    }
}

testApprovalWorkflow().then(success => {
    process.exit(success ? 0 : 1);
});
