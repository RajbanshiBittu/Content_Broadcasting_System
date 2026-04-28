import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 5000;
const BASE_URL = `http://localhost:${PORT}`;

let testResults = [];
let authToken = null;
let teacherToken = null;
let principalToken = null;
let principalId = null;
let contentId = null;

// Generate unique test emails with timestamp
const timestamp = Date.now();
const TEACHER_EMAIL = `teacher_${timestamp}@test.com`;
const PRINCIPAL_EMAIL = `principal_${timestamp}@test.com`;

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

// Test helper
async function test(name, fn) {
    try {
        console.log(`\n🧪 Testing: ${name}`);
        await fn();
        testResults.push({ name, status: '✅ PASS' });
        console.log(`✅ PASS: ${name}`);
    } catch (error) {
        testResults.push({ name, status: '❌ FAIL', error: error.message });
        console.error(`❌ FAIL: ${name}`);
        console.error(`   Error: ${error.message}`);
    }
}

// Test 1: User Signup
async function testSignup() {
    const payload = {
        name: 'Test Teacher',
        email: TEACHER_EMAIL,
        phone: '1234567890',
        password: 'Password123',
        role: 'teacher'
    };

    const response = await makeRequest('POST', '/api/v1/register', payload);
    
    if (response.status !== 201) {
        throw new Error(`Expected 201, got ${response.status}: ${JSON.stringify(response.data)}`);
    }
    
    if (!response.data.success) {
        throw new Error(`Signup failed: ${response.data.message}`);
    }
    
    console.log('   Response:', response.data);
}

// Test 2: User Signup with different role (Principal)
async function testSignupPrincipal() {
    const payload = {
        name: 'Test Principal',
        email: PRINCIPAL_EMAIL,
        phone: '9876543210',
        password: 'Password123',
        role: 'principal'
    };

    const response = await makeRequest('POST', '/api/v1/register', payload);
    
    if (response.status !== 201) {
        throw new Error(`Expected 201, got ${response.status}: ${JSON.stringify(response.data)}`);
    }
    
    if (!response.data.success) {
        throw new Error(`Principal signup failed: ${response.data.message}`);
    }
    
    console.log('   Response:', response.data);
}

// Test 3: User Login (Teacher)
async function testLogin() {
    const payload = {
        email: TEACHER_EMAIL,
        password: 'Password123'
    };

    const response = await makeRequest('POST', '/api/v1/login', payload);
    
    if (response.status !== 200) {
        throw new Error(`Expected 200, got ${response.status}: ${JSON.stringify(response.data)}`);
    }
    
    if (!response.data.success || !response.data.token) {
        throw new Error(`Login failed: ${response.data.message}`);
    }
    
    teacherToken = response.data.token;
    console.log('   Token:', teacherToken.substring(0, 20) + '...');
    console.log('   User:', response.data.user);
}

// Test 4: User Login (Principal)
async function testLoginPrincipal() {
    const payload = {
        email: PRINCIPAL_EMAIL,
        password: 'Password123'
    };

    const response = await makeRequest('POST', '/api/v1/login', payload);
    
    if (response.status !== 200) {
        throw new Error(`Expected 200, got ${response.status}: ${JSON.stringify(response.data)}`);
    }
    
    if (!response.data.success || !response.data.token) {
        throw new Error(`Login failed: ${response.data.message}`);
    }
    
    principalToken = response.data.token;
    principalId = response.data.user.id;
    console.log('   Token:', principalToken.substring(0, 20) + '...');
    console.log('   User:', response.data.user);
}

// Test 5: Login validation - missing email
async function testLoginMissingEmail() {
    const payload = {
        password: 'Password123'
    };

    const response = await makeRequest('POST', '/api/v1/login', payload);
    
    if (response.status !== 400) {
        throw new Error(`Expected 400, got ${response.status}`);
    }
    
    console.log('   Response:', response.data);
}

// Test 6: Logout
async function testLogout() {
    const response = await makeRequest('POST', '/api/v1/logout', null, {
        'Authorization': `Bearer ${teacherToken}`
    });
    
    if (response.status !== 200) {
        throw new Error(`Expected 200, got ${response.status}: ${JSON.stringify(response.data)}`);
    }
    
    if (!response.data.success) {
        throw new Error(`Logout failed: ${response.data.message}`);
    }
    
    console.log('   Response:', response.data);
}

// Test 7: Get live content (without auth)
async function testGetLiveContent() {
    const response = await makeRequest('GET', '/api/v1/content/live?teacher_id=1&subject=math');
    
    if (response.status !== 200) {
        throw new Error(`Expected 200, got ${response.status}: ${JSON.stringify(response.data)}`);
    }
    
    console.log('   Response:', response.data);
}

// Test 8: Get live content - missing parameters
async function testGetLiveContentMissingParams() {
    const response = await makeRequest('GET', '/api/v1/content/live');
    
    if (response.status !== 400) {
        throw new Error(`Expected 400, got ${response.status}`);
    }
    
    console.log('   Response:', response.data);
}

// Test 9: Get pending content (Principal only)
async function testGetPendingContent() {
    const response = await makeRequest('GET', '/api/v1/principal/content/pending', null, {
        'Authorization': `Bearer ${principalToken}`
    });
    
    if (response.status !== 200) {
        throw new Error(`Expected 200, got ${response.status}: ${JSON.stringify(response.data)}`);
    }
    
    console.log('   Response:', response.data);
}

// Test 10: Get pending content without auth
async function testGetPendingContentNoAuth() {
    const response = await makeRequest('GET', '/api/v1/principal/content/pending');
    
    if (response.status !== 401) {
        throw new Error(`Expected 401, got ${response.status}`);
    }
    
    console.log('   Response:', response.data);
}

// Test 11: Get pending content with wrong role (teacher)
async function testGetPendingContentWrongRole() {
    const response = await makeRequest('GET', '/api/v1/principal/content/pending', null, {
        'Authorization': `Bearer ${teacherToken}`
    });
    
    if (response.status !== 403) {
        throw new Error(`Expected 403, got ${response.status}`);
    }
    
    console.log('   Response:', response.data);
}

// Test 12: Get my content (Teacher)
async function testGetMyContent() {
    const response = await makeRequest('GET', '/api/v1/teacher/content', null, {
        'Authorization': `Bearer ${teacherToken}`
    });
    
    if (response.status !== 200) {
        throw new Error(`Expected 200, got ${response.status}: ${JSON.stringify(response.data)}`);
    }
    
    console.log('   Response:', response.data);
}

// Test 13: Get my content without auth
async function testGetMyContentNoAuth() {
    const response = await makeRequest('GET', '/api/v1/teacher/content');
    
    if (response.status !== 401) {
        throw new Error(`Expected 401, got ${response.status}`);
    }
    
    console.log('   Response:', response.data);
}

// Test 14: Get my content with wrong role (principal)
async function testGetMyContentWrongRole() {
    const response = await makeRequest('GET', '/api/v1/teacher/content', null, {
        'Authorization': `Bearer ${principalToken}`
    });
    
    if (response.status !== 403) {
        throw new Error(`Expected 403, got ${response.status}`);
    }
    
    console.log('   Response:', response.data);
}

// Test 15: Approve/reject content without auth
async function testApproveContentNoAuth() {
    const response = await makeRequest('PATCH', '/api/v1/principal/content/1/status', {
        status: 'approved'
    });
    
    if (response.status !== 401) {
        throw new Error(`Expected 401, got ${response.status}`);
    }
    
    console.log('   Response:', response.data);
}

// Test 16: Approve/reject content with wrong role
async function testApproveContentWrongRole() {
    const response = await makeRequest('PATCH', '/api/v1/principal/content/1/status', 
        { status: 'approved' },
        { 'Authorization': `Bearer ${teacherToken}` }
    );
    
    if (response.status !== 403) {
        throw new Error(`Expected 403, got ${response.status}`);
    }
    
    console.log('   Response:', response.data);
}

// Test 17: Approve/reject content - missing status
async function testApproveContentMissingStatus() {
    const response = await makeRequest('PATCH', '/api/v1/principal/content/1/status', 
        {},
        { 'Authorization': `Bearer ${principalToken}` }
    );
    
    if (response.status !== 400) {
        throw new Error(`Expected 400, got ${response.status}`);
    }
    
    console.log('   Response:', response.data);
}

// Run all tests
async function runAllTests() {
    console.log('🚀 Starting Content Broadcasting System API Tests\n');
    console.log(`Base URL: ${BASE_URL}\n`);
    console.log(`Test User Emails:`);
    console.log(`  Teacher: ${TEACHER_EMAIL}`);
    console.log(`  Principal: ${PRINCIPAL_EMAIL}\n`);
    
    try {
        // Auth Tests
        console.log('\n📝 ========== AUTHENTICATION TESTS ==========');
        await test('Signup - Teacher', testSignup);
        await test('Signup - Principal', testSignupPrincipal);
        await test('Login - Teacher', testLogin);
        await test('Login - Principal', testLoginPrincipal);
        await test('Login - Missing email validation', testLoginMissingEmail);
        await test('Logout - Authenticated', testLogout);

        // Public Routes Tests
        console.log('\n📝 ========== PUBLIC ROUTES TESTS ==========');
        await test('Get live content', testGetLiveContent);
        await test('Get live content - Missing parameters', testGetLiveContentMissingParams);

        // Principal Routes Tests
        console.log('\n📝 ========== PRINCIPAL ROUTES TESTS ==========');
        await test('Get pending content - Principal', testGetPendingContent);
        await test('Get pending content - No auth', testGetPendingContentNoAuth);
        await test('Get pending content - Wrong role', testGetPendingContentWrongRole);
        await test('Approve/reject content - No auth', testApproveContentNoAuth);
        await test('Approve/reject content - Wrong role', testApproveContentWrongRole);
        await test('Approve/reject content - Missing status', testApproveContentMissingStatus);

        // Teacher Routes Tests
        console.log('\n📝 ========== TEACHER ROUTES TESTS ==========');
        await test('Get my content - Teacher', testGetMyContent);
        await test('Get my content - No auth', testGetMyContentNoAuth);
        await test('Get my content - Wrong role', testGetMyContentWrongRole);

    } catch (error) {
        console.error('Fatal error during testing:', error.message);
    }

    // Print summary
    console.log('\n\n📊 ========== TEST SUMMARY ==========');
    console.log(`Total Tests: ${testResults.length}`);
    const passed = testResults.filter(r => r.status.includes('PASS')).length;
    const failedCount = testResults.filter(r => r.status.includes('FAIL')).length;
    console.log(`Passed: ${passed}`);
    console.log(`Failed: ${failedCount}\n`);

    if (failedCount > 0) {
        console.log('❌ FAILED TESTS:');
        testResults.filter(r => r.status.includes('FAIL')).forEach(r => {
            console.log(`  - ${r.name}: ${r.error}`);
        });
        process.exit(1);
    } else {
        console.log('✅ ALL TESTS PASSED!');
        process.exit(0);
    }
}

// Wait for server to be ready and run tests
function waitForServer(callback) {
    const maxAttempts = 30;
    let attempts = 0;

    function checkServer() {
        const req = http.get(`${BASE_URL}/api/v1/content/live?teacher_id=1&subject=math`, (res) => {
            console.log('✅ Server is ready!\n');
            callback();
        });

        req.on('error', () => {
            attempts++;
            if (attempts < maxAttempts) {
                console.log(`Waiting for server... (${attempts}/${maxAttempts})`);
                setTimeout(checkServer, 1000);
            } else {
                console.error('❌ Server failed to start within timeout');
                process.exit(1);
            }
        });

        req.end();
    }

    checkServer();
}

// Start testing
waitForServer(runAllTests);
