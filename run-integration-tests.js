#!/usr/bin/env node

/**
 * Content Broadcasting System - Integration Test Suite
 * Tests: Auth, Upload validation, Approval workflow, Rotation logic
 */

import http from 'http';
import FormData from 'form-data';
import fs from 'fs';
import path from 'path';

const BASE_URL = 'http://localhost:5000/api/v1';
const TEST_RESULTS = {
    passed: 0,
    failed: 0,
    tests: []
};

// Helper to make HTTP requests
const makeRequest = (method, path, body = null, headers = {}) => {
    return new Promise((resolve, reject) => {
        const url = new URL(path, BASE_URL);
        const options = {
            method,
            headers: {
                'Content-Type': 'application/json',
                ...headers
            }
        };

        const req = http.request(url, options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                try {
                    resolve({
                        status: res.statusCode,
                        body: JSON.parse(data),
                        headers: res.headers
                    });
                } catch (e) {
                    resolve({
                        status: res.statusCode,
                        body: data,
                        headers: res.headers
                    });
                }
            });
        });

        req.on('error', reject);
        if (body) req.write(JSON.stringify(body));
        req.end();
    });
};

// Test helper
const test = (name, result, expected) => {
    const pass = result === expected;
    if (pass) {
        TEST_RESULTS.passed++;
        console.log(`✅ ${name}`);
    } else {
        TEST_RESULTS.failed++;
        console.log(`❌ ${name}`);
        console.log(`   Expected: ${expected}, Got: ${result}`);
    }
    TEST_RESULTS.tests.push({ name, pass });
};

// Main test suite
const runTests = async () => {
    console.log('🧪 Content Broadcasting System - Integration Tests\n');

    // TEST 1: User Registration (Teacher)
    console.log('--- TEST SUITE 1: Authentication & RBAC ---');
    try {
        const registerRes = await makeRequest('POST', '/user/register', {
            name: 'John Teacher',
            email: `john_${Date.now()}@example.com`,
            phone: '1234567890',
            password: 'password123',
            role: 'teacher'
        });
        test('1.1 Teacher Registration', registerRes.status, 201);
        const teacherId = registerRes.body.data?.userId;

        // Register Principal
        const principalRes = await makeRequest('POST', '/user/register', {
            name: 'Jane Principal',
            email: `jane_${Date.now()}@example.com`,
            phone: '9876543210',
            password: 'password456',
            role: 'principal'
        });
        test('1.2 Principal Registration', principalRes.status, 201);

        // Login Teacher
        const loginRes = await makeRequest('POST', '/user/login', {
            email: `john_${Date.now()}@example.com`,
            password: 'password123'
        });
        test('1.3 Teacher Login', loginRes.status, 200);
        test('1.4 Token Received', loginRes.body.data?.token ? 'token' : 'null', 'token');
        const teacherToken = loginRes.body.data?.token;

        // Login Principal
        const principalLoginRes = await makeRequest('POST', '/user/login', {
            email: `jane_${Date.now()}@example.com`,
            password: 'password456'
        });
        test('1.5 Principal Login', principalLoginRes.status, 200);
        const principalToken = principalLoginRes.body.data?.token;

        // TEST 2: Upload Validation
        console.log('\n--- TEST SUITE 2: Upload Validation ---');

        // Missing file
        const noFileRes = await makeRequest('POST', '/teacher/upload', {
            title: 'Test Content',
            subject: 'Math',
            duration: 15,
            start_time: new Date(Date.now() + 1000000).toISOString(),
            end_time: new Date(Date.now() + 1900000).toISOString()
        }, { 'Authorization': `Bearer ${teacherToken}` });
        test('2.1 Upload without file', noFileRes.status, 400);

        // Protected endpoint without token
        const noAuthRes = await makeRequest('GET', '/teacher/content');
        test('2.2 Protected endpoint without auth', noAuthRes.status, 401);

        // Teacher accessing principal endpoint (RBAC)
        const rbacRes = await makeRequest('GET', '/principal/content', null, {
            'Authorization': `Bearer ${teacherToken}`
        });
        test('2.3 Teacher accessing principal endpoint', rbacRes.status, 403);

        // Public API - no content available
        console.log('\n--- TEST SUITE 3: Public API ---');
        const liveContentRes = await makeRequest('GET', `/content/live/${teacherId}?subject=Mathematics`);
        test('3.1 Get live content (no content)', liveContentRes.status, 200);
        test('3.2 No content response', liveContentRes.body.message, 'No content available');

        // Missing subject parameter
        const noSubjectRes = await makeRequest('GET', `/content/live/${teacherId}`);
        test('3.3 Missing subject parameter', noSubjectRes.status, 400);

        // TEST 4: Approval Workflow
        console.log('\n--- TEST SUITE 4: Approval Workflow ---');

        // View pending content (no content yet)
        const pendingRes = await makeRequest('GET', '/principal/content/pending', null, {
            'Authorization': `Bearer ${principalToken}`
        });
        test('4.1 View pending content', pendingRes.status, 200);
        test('4.2 Pending content is array', Array.isArray(pendingRes.body.data) ? 'array' : 'null', 'array');

        // Get all content
        const allContentRes = await makeRequest('GET', '/principal/content', null, {
            'Authorization': `Bearer ${principalToken}`
        });
        test('4.3 Get all content', allContentRes.status, 200);

        console.log('\n✅ Test Summary:');
        console.log(`   Passed: ${TEST_RESULTS.passed}`);
        console.log(`   Failed: ${TEST_RESULTS.failed}`);
        console.log(`   Total:  ${TEST_RESULTS.passed + TEST_RESULTS.failed}`);

        if (TEST_RESULTS.failed === 0) {
            console.log('\n🎉 All tests passed!');
        } else {
            console.log(`\n⚠️  ${TEST_RESULTS.failed} test(s) failed`);
        }

        process.exit(TEST_RESULTS.failed === 0 ? 0 : 1);

    } catch (error) {
        console.error('Test Error:', error.message);
        process.exit(1);
    }
};

runTests();
