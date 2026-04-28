import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 5000;
const BASE_URL = `http://localhost:${PORT}`;

// Helper: Make HTTP request
function request(method, endpoint, data = null, headers = {}) {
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
            }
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
        if (data) req.write(JSON.stringify(data));
        req.end();
    });
}

// Helper: Multipart file upload
function uploadFile(endpoint, fields, filePath, fileFieldName, token) {
    return new Promise((resolve, reject) => {
        const boundary = '----FormBoundary' + Date.now();
        const url = new URL(endpoint, BASE_URL);

        let body = '';
        for (const [key, value] of Object.entries(fields)) {
            body += `--${boundary}\r\n`;
            body += `Content-Disposition: form-data; name="${key}"\r\n\r\n`;
            body += `${value}\r\n`;
        }

        const fileName = path.basename(filePath);
        const fileData = fs.readFileSync(filePath);
        body += `--${boundary}\r\n`;
        body += `Content-Disposition: form-data; name="${fileFieldName}"; filename="${fileName}"\r\n`;
        body += `Content-Type: video/mp4\r\n\r\n`;

        const endBoundary = `\r\n--${boundary}--\r\n`;
        const totalLength = Buffer.byteLength(body) + fileData.length + Buffer.byteLength(endBoundary);

        const options = {
            hostname: url.hostname,
            port: url.port,
            path: url.pathname,
            method: 'POST',
            headers: {
                'Content-Type': `multipart/form-data; boundary=${boundary}`,
                'Content-Length': totalLength,
                'Authorization': `Bearer ${token}`
            }
        };

        const req = http.request(options, (res) => {
            let responseData = '';
            res.on('data', chunk => responseData += chunk);
            res.on('end', () => {
                try {
                    resolve({ status: res.statusCode, data: JSON.parse(responseData) });
                } catch {
                    resolve({ status: res.statusCode, data: responseData });
                }
            });
        });

        req.on('error', reject);
        req.write(body);
        req.write(fileData);
        req.write(endBoundary);
        req.end();
    });
}

// Test state
let teacherToken = null;
let principalToken = null;
let teacherId = null;
let principalId = null;
let contentId = null;

// Create a dummy video file for upload
const dummyFilePath = path.join(__dirname, 'uploads', 'test-dummy.mp4');

function setupDummyFile() {
    if (!fs.existsSync(path.dirname(dummyFilePath))) {
        fs.mkdirSync(path.dirname(dummyFilePath), { recursive: true });
    }
    // Write a minimal fake MP4 header
    fs.writeFileSync(dummyFilePath, Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6F, 0x6D]));
}

function cleanupDummyFile() {
    if (fs.existsSync(dummyFilePath)) {
        fs.unlinkSync(dummyFilePath);
    }
}

async function runTests() {
    console.log('\n========================================');
    console.log('  CONTENT BROADCASTING SYSTEM TESTS');
    console.log('========================================\n');

    setupDummyFile();

    let passed = 0;
    let failed = 0;

    function check(name, condition, details = '') {
        if (condition) {
            console.log(`✅ PASSED: ${name}`);
            passed++;
        } else {
            console.log(`❌ FAILED: ${name}`);
            if (details) console.log('   Details:', JSON.stringify(details, null, 2));
            failed++;
        }
    }

    try {
        // ========== 1. REGISTER TEACHER ==========
        console.log('\n--- 1. REGISTER TEACHER ---');
        const teacherEmail = `teacher_${Date.now()}@test.com`;
        const regTeacher = await request('POST', '/api/v1/register', {
            name: 'Test Teacher',
            email: teacherEmail,
            phone: '1234567890',
            password: 'password123',
            role: 'teacher'
        });
        check('Teacher registration returns 201', regTeacher.status === 201, regTeacher.data);
        check('Teacher registration success flag', regTeacher.data?.success === true, regTeacher.data);

        // ========== 2. REGISTER PRINCIPAL ==========
        console.log('\n--- 2. REGISTER PRINCIPAL ---');
        const principalEmail = `principal_${Date.now()}@test.com`;
        const regPrincipal = await request('POST', '/api/v1/register', {
            name: 'Test Principal',
            email: principalEmail,
            phone: '9876543210',
            password: 'password123',
            role: 'principal'
        });
        check('Principal registration returns 201', regPrincipal.status === 201, regPrincipal.data);
        check('Principal registration success flag', regPrincipal.data?.success === true, regPrincipal.data);

        // ========== 3. LOGIN TEACHER ==========
        console.log('\n--- 3. LOGIN TEACHER ---');
        const loginTeacher = await request('POST', '/api/v1/login', {
            email: teacherEmail,
            password: 'password123'
        });
        teacherToken = loginTeacher.data?.token;
        teacherId = loginTeacher.data?.user?.id;
        check('Teacher login returns 200', loginTeacher.status === 200, loginTeacher.data);
        check('Teacher login returns token', !!teacherToken, loginTeacher.data);
        check('Teacher login returns user id', !!teacherId, loginTeacher.data);
        check('Teacher role is correct', loginTeacher.data?.user?.role === 'teacher', loginTeacher.data);

        // ========== 4. LOGIN PRINCIPAL ==========
        console.log('\n--- 4. LOGIN PRINCIPAL ---');
        const loginPrincipal = await request('POST', '/api/v1/login', {
            email: principalEmail,
            password: 'password123'
        });
        principalToken = loginPrincipal.data?.token;
        principalId = loginPrincipal.data?.user?.id;
        check('Principal login returns 200', loginPrincipal.status === 200, loginPrincipal.data);
        check('Principal login returns token', !!principalToken, loginPrincipal.data);
        check('Principal role is correct', loginPrincipal.data?.user?.role === 'principal', loginPrincipal.data);

        // ========== 5. REGISTER VALIDATION ==========
        console.log('\n--- 5. REGISTER VALIDATION ---');
        const invalidReg = await request('POST', '/api/v1/register', {
            name: 'ab',
            email: 'not-an-email',
            password: '123'
        });
        check('Invalid registration returns 400', invalidReg.status === 400, invalidReg.data);

        // ========== 6. LOGIN VALIDATION ==========
        console.log('\n--- 6. LOGIN VALIDATION ---');
        const invalidLogin = await request('POST', '/api/v1/login', {
            email: 'bad-email',
            password: ''
        });
        check('Invalid login returns 400', invalidLogin.status === 400, invalidLogin.data);

        // ========== 7. UNAUTHORIZED ACCESS ==========
        console.log('\n--- 7. UNAUTHORIZED ACCESS ---');
        const noAuthUpload = await request('POST', '/api/v1/teacher/upload', {});
        check('Upload without auth returns 401', noAuthUpload.status === 401, noAuthUpload.data);

        const noAuthPending = await request('GET', '/api/v1/principal/content/pending');
        check('Pending without auth returns 401', noAuthPending.status === 401, noAuthPending.data);

        // ========== 8. FORBIDDEN ACCESS (Teacher trying principal route) ==========
        console.log('\n--- 8. FORBIDDEN ACCESS ---');
        const teacherAsPrincipal = await request('GET', '/api/v1/principal/content/pending', null, {
            'Authorization': `Bearer ${teacherToken}`
        });
        check('Teacher accessing principal route returns 403', teacherAsPrincipal.status === 403, teacherAsPrincipal.data);

        // ========== 9. TEACHER UPLOAD CONTENT ==========
        console.log('\n--- 9. TEACHER UPLOAD CONTENT ---');
        const now = new Date();
        const startTime = new Date(now.getTime() + 60000).toISOString(); // 1 min from now
        const endTime = new Date(now.getTime() + 3600000).toISOString(); // 1 hour from now

        const uploadRes = await uploadFile('/api/v1/teacher/upload', {
            title: 'Test Math Lesson',
            subject: 'Mathematics',
            duration: '10',
            start_time: startTime,
            end_time: endTime
        }, dummyFilePath, 'file', teacherToken);

        check('Upload returns 201', uploadRes.status === 201, uploadRes.data);
        check('Upload success flag', uploadRes.data?.success === true, uploadRes.data);
        contentId = uploadRes.data?.data?.contentId;
        check('Upload returns contentId', !!contentId, uploadRes.data);

        // ========== 10. TEACHER GET MY CONTENT ==========
        console.log('\n--- 10. TEACHER GET MY CONTENT ---');
        const myContent = await request('GET', '/api/v1/teacher/content', null, {
            'Authorization': `Bearer ${teacherToken}`
        });
        check('Get my content returns 200', myContent.status === 200, myContent.data);
        check('Get my content has data array', Array.isArray(myContent.data?.data), myContent.data);
        check('Get my content includes uploaded item', myContent.data?.data?.some(c => c.id === contentId), myContent.data);

        // ========== 11. PRINCIPAL GET PENDING CONTENT ==========
        console.log('\n--- 11. PRINCIPAL GET PENDING CONTENT ---');
        const pendingContent = await request('GET', '/api/v1/principal/content/pending', null, {
            'Authorization': `Bearer ${principalToken}`
        });
        check('Get pending returns 200', pendingContent.status === 200, pendingContent.data);
        check('Get pending has data array', Array.isArray(pendingContent.data?.data), pendingContent.data);
        check('Get pending includes uploaded content', pendingContent.data?.data?.some(c => c.id === contentId), pendingContent.data);

        // ========== 12. PRINCIPAL APPROVE CONTENT ==========
        console.log('\n--- 12. PRINCIPAL APPROVE CONTENT ---');
        const approveRes = await request('PATCH', `/api/v1/principal/content/${contentId}/status`, {
            status: 'approved'
        }, {
            'Authorization': `Bearer ${principalToken}`
        });
        check('Approve returns 200', approveRes.status === 200, approveRes.data);
        check('Approve success flag', approveRes.data?.success === true, approveRes.data);

        // ========== 13. PRINCIPAL REJECT VALIDATION ==========
        console.log('\n--- 13. PRINCIPAL REJECT VALIDATION ---');
        const rejectValidation = await request('PATCH', `/api/v1/principal/content/${contentId}/status`, {
            status: 'rejected'
        }, {
            'Authorization': `Bearer ${principalToken}`
        });
        // Should fail because rejection_reason is required when status is rejected
        check('Reject without reason returns 400', rejectValidation.status === 400, rejectValidation.data);

        // ========== 14. PUBLIC GET LIVE CONTENT ==========
        console.log('\n--- 14. PUBLIC GET LIVE CONTENT ---');
        const liveContent = await request('GET', `/api/v1/content/live?teacher_id=${teacherId}&subject=Mathematics`);
        check('Live content returns 200', liveContent.status === 200, liveContent.data);
        check('Live content has success flag', liveContent.data?.success === true, liveContent.data);

        // ========== 15. PUBLIC LIVE CONTENT VALIDATION ==========
        console.log('\n--- 15. PUBLIC LIVE CONTENT VALIDATION ---');
        const liveNoParams = await request('GET', '/api/v1/content/live');
        check('Live without params returns 400', liveNoParams.status === 400, liveNoParams.data);

        // ========== 16. LOGOUT ==========
        console.log('\n--- 16. LOGOUT ---');
        const logoutRes = await request('POST', '/api/v1/logout', null, {
            'Authorization': `Bearer ${teacherToken}`
        });
        check('Logout returns 200', logoutRes.status === 200, logoutRes.data);
        check('Logout success flag', logoutRes.data?.success === true, logoutRes.data);

    } catch (error) {
        console.error('\n💥 TEST RUNNER ERROR:', error.message);
        failed++;
    }

    cleanupDummyFile();

    console.log('\n========================================');
    console.log(`  RESULTS: ${passed} passed, ${failed} failed`);
    console.log('========================================\n');

    process.exit(failed > 0 ? 1 : 0);
}

// Wait a moment for server to be ready, then run tests
console.log('Waiting for server to be ready...');
setTimeout(runTests, 2000);

