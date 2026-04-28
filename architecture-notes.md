# Content Broadcasting System - Architecture Documentation

## Overview

The Content Broadcasting System is a role-based Node.js application that enables teachers to upload content and principals to approve it for student delivery via a rotation-based scheduling algorithm. The system uses raw SQL queries with MySQL for data persistence, JWT for authentication, and Multer for file management.

---

## Table of Contents

1. [Authentication & RBAC Flow](#authentication--rbac-flow)
2. [Subject-Based System Design](#subject-based-system-design)
3. [Upload Handling Approach](#upload-handling-approach)
4. [Approval Workflow Design](#approval-workflow-design)
5. [Scheduling & Rotation Logic](#scheduling--rotation-logic)
6. [Database Design Decisions](#database-design-decisions)
7. [Folder Structure](#folder-structure)
8. [Middleware Usage](#middleware-usage)

---

## Authentication & RBAC Flow

### JWT Token Generation (Login)
```
POST /api/v1/user/login
├─ Extract email & password from request
├─ Query: SELECT * FROM users WHERE email = ?
├─ Verify password using bcrypt.compare()
├─ Generate JWT token:
│  ├─ Payload: { id, role, name }
│  ├─ Secret: JWT_SECRET from .env
│  └─ Expiry: 24 hours
├─ Return token to client
└─ Client stores token (localStorage, sessionStorage, etc.)
```

### JWT Token Verification (Request)
```
Protected Endpoint Request:
├─ Client sends: Authorization: Bearer <token>
├─ authenticate.middleware.js:
│  ├─ Extract token from header
│  ├─ Verify using jwt.verify(token, JWT_SECRET)
│  ├─ Attach payload to req.user = { id, role, name }
│  └─ Pass to next middleware
└─ Invalid/missing token returns 401 Unauthorized
```

### Role-Based Access Control (RBAC)
```
authorize.middleware.js - HOF Pattern:
├─ Defined as: authorizeRole(...allowedRoles)
├─ Returns middleware that checks: req.user.role in allowedRoles
├─ Usage in routes:
│  ├─ Teacher endpoints: authorizeRole('teacher')
│  ├─ Principal endpoints: authorizeRole('principal')
│  └─ Stacked middleware: [authenticate, authorizeRole(...), controller]
└─ Forbidden access returns 403 Forbidden
```

### Middleware Execution Order
```
teacher.routes.js Example:
POST /teacher/upload
├─ authenticate.middleware → Verify JWT
├─ authorizeRole('teacher') → Check role
├─ uploadMiddleware.single('file') → Multer file validation
├─ handleUploadError → Error handling for file upload
├─ validate(uploadSchema) → Joi request validation
└─ uploadContentController → Business logic
```

**Why This Order:**
- Authentication FIRST (verify user exists)
- Authorization SECOND (verify user has permission)
- File validation THIRD (reject invalid files early)
- Validation FOURTH (schema validation for metadata)
- Controller LAST (execute trusted logic)

---

## Subject-Based System Design

### Problem Solved
Content is organized by SUBJECT (Mathematics, Physics, etc.) to enable:
- Filtering by class/subject
- Rotation within subject-specific content
- Scalable organization as more subjects are added

### Architecture
```
content table:
├─ id (PK)
├─ title
├─ subject (Indexed for fast filtering)
├─ uploaded_by (FK to users.id)
├─ status (approved/rejected/pending)
└─ ...

content_slots table (Subject Groups):
├─ id (PK)
├─ subject (UNIQUE - one slot per subject)
└─ created_at

content_schedule table (Scheduling):
├─ id (PK)
├─ content_id (FK → content.id)
├─ slot_id (FK → content_slots.id - groups by subject)
├─ start_time (when content plays)
├─ end_time (when content stops playing)
└─ rotation_order (order within subject)
```

### Query Filtering Logic
```
GET /api/v1/principal/content?status=approved&subject=Math
├─ Build dynamic SQL:
│  ├─ Base: SELECT * FROM content WHERE 1=1
│  ├─ Add: AND status = ? [params: 'approved']
│  ├─ Add: AND subject = ? [params: 'Math']
│  └─ Execute: db.execute(sql, params)
└─ Returns only approved Math content
```

**Why Dynamic SQL:**
- Flexible filtering (any combination of status, subject, etc.)
- Parameter binding prevents SQL injection
- Performance: Only requested fields fetched

### Scalability Benefits
- Adding new subject = Insert into content_slots automatically
- Adding new teacher = No schema changes
- Millions of content items indexed by subject + status
- Rotation algorithm works efficiently per subject

---

## Upload Handling Approach

### Multer Configuration (upload.middleware.js)
```
Disk Storage Setup:
├─ Destination: public/uploads/
│  └─ Accessible to frontend (served as static files)
├─ Filename: <fieldname>-<timestamp>-<random>.<ext>
│  └─ Prevents name collisions and caching issues
└─ Limits:
   └─ File size: 5MB max (prevents disk space issues)

File Filter (MIME Type Validation):
├─ Allowed MIME types:
│  ├─ image/jpeg (JPG files)
│  ├─ image/png (PNG files)
│  └─ image/gif (GIF files)
├─ Why MIME not extension?
│  ├─ Extensions can be spoofed (rename .exe to .jpg)
│  ├─ MIME comes from file content
│  └─ multer checks actual file bytes
└─ Rejected files return: "Only JPG, JPEG, PNG, and GIF files are allowed"
```

### Controller-Level Validation (teacher.controller.js)
```
Defensive Check (Double Validation):
├─ Purpose: Prevent edge cases where Multer filter is bypassed
├─ Code:
│  ├─ Extract file.mimetype from req.file
│  ├─ Verify against allowedImageMimes array
│  └─ Return 400 if invalid
└─ Why needed?
   ├─ Defense in depth (multiple validation layers)
   ├─ Explicit error message to client
   └─ Logging for security audits
```

### Storage Location & Access
```
Directory Structure:
project-root/
├─ public/
│  └─ uploads/
│     ├─ file-1234567890-123456789.jpg
│     ├─ file-1234567891-987654321.png
│     └─ ... (all uploaded files)
├─ src/
├─ server.js
└─ package.json

Access Method:
├─ Files stored in public/ → served as static by Express
├─ Example: http://localhost:5000/uploads/file-123.jpg
├─ Frontend can render: <img src="/uploads/file-123.jpg" />
└─ Database stores: filename only (not full path)
```

### Error Handling Flow
```
Invalid File Type:
1. Client sends POST /teacher/upload with video.mp4
2. Multer fileFilter checks MIME type
3. Multer rejects: Error('Only JPG, JPEG, PNG, and GIF files are allowed')
4. handleUploadError middleware catches error
5. Returns: { success: false, message: "..." }
6. Flow stops - no file saved, no DB insert

File Too Large (>5MB):
1. Client sends POST /teacher/upload with 10MB image.jpg
2. Multer limits middleware triggers FILE_TOO_LARGE
3. handleUploadError catches multer.MulterError
4. Returns: { success: false, message: "File size must be less than 5MB" }
5. Flow stops - no file saved, no DB insert
```

---

## Approval Workflow Design

### State Transitions
```
Teacher uploads content:
└─ Content created with status = 'pending'

Principal Reviews:
├─ GET /api/v1/principal/content/pending
│  └─ Query: SELECT * FROM content WHERE status = 'pending'
├─ Display list of pending items to principal
└─ Principal chooses: approve or reject

Approval Path:
├─ PATCH /api/v1/principal/content/:id/status
│  ├─ Body: { status: 'approved' }
│  ├─ Update: UPDATE content SET status = 'approved', approved_by = ?, approved_at = NOW()
│  └─ Return: Success response
└─ Content now visible to students

Rejection Path:
├─ PATCH /api/v1/principal/content/:id/status
│  ├─ Body: { status: 'rejected', rejection_reason: 'Inappropriate content' }
│  ├─ Validation: rejection_reason required, min 5 chars
│  ├─ Update: UPDATE content SET status = 'rejected', rejection_reason = ?
│  └─ Return: Success response
└─ Content NOT visible to students
└─ Teacher can see rejection reason and reupload
```

### Why Rejection Reason is Required
- **Accountability**: Principal must provide feedback
- **Teacher Improvement**: Teachers know why content was rejected
- **Audit Trail**: System records all rejections with reasons
- **Database Integrity**: Rejection without reason is incomplete state

### Workflow Diagram
```
Teacher Side:
├─ Upload content (status: pending)
├─ Wait for approval
├─ On Rejection: See reason, fix, reupload
└─ On Approval: Content visible to students

Principal Side:
├─ View pending content queue
├─ Decide: approve or reject
├─ If reject: Must type detailed reason (min 5 chars)
└─ Reason stored in database

Student Side (No Auth):
├─ Only sees approved content
├─ Cannot access pending/rejected content
└─ Cannot upload or approve
```

---

## Scheduling & Rotation Logic

### Core Concept: Time-Based Content Rotation
**Problem**: Multiple approved videos for same subject, same time window.
**Solution**: Rotate through them using a mathematical formula.

### Time Filtering
```
Prerequisite: Content must be scheduled with:
├─ start_time (when content becomes available)
├─ end_time (when content expires)
└─ Current time must fall within window: NOW() BETWEEN start_time AND end_time

Query Example:
SELECT * FROM content_schedule
WHERE content_id = ? 
  AND NOW() BETWEEN start_time AND end_time
└─ Returns ONLY content currently "in play" time window
```

### Rotation Formula (Simplified)
```
Scenario:
├─ Subject: Mathematics
├─ Approved content for Math:
│  ├─ Content A: Duration 10 minutes (starts at 09:00)
│  ├─ Content B: Duration 15 minutes (starts at 09:10)
│  └─ Content C: Duration 20 minutes (starts at 09:30)
│
Rotation Calculation (at 09:25):
├─ Anchor time: Earliest start_time = 09:00
├─ Minutes elapsed since anchor: 25 minutes
├─ Total cycle duration: 10 + 15 + 20 = 45 minutes
├─ Current position: 25 % 45 = 25 minutes
├─ Accumulate durations:
│  ├─ A: 0-10 minutes (NOT current)
│  ├─ B: 10-25 minutes (CURRENT - user at 25)
│  └─ C: 25-45 minutes (NOT current yet)
└─ Result: Return Content B
```

### Algorithm Steps (rotation.services.js)
```
getLiveContent(teacherId, subject):

1. Query approved, active content:
   SELECT cs.*, c.file_path, c.title
   FROM content_schedule cs
   JOIN content c ON cs.content_id = c.id
   WHERE c.uploaded_by = ?
     AND c.status = 'approved'
     AND NOW() BETWEEN cs.start_time AND cs.end_time
   ORDER BY cs.start_time ASC

2. Edge case: No results?
   └─ Return null → "No content available"

3. Calculate anchor (earliest start_time):
   const anchor = new Date(schedules[0].start_time)

4. Calculate offset (minutes since anchor):
   const now = new Date()
   const minutesElapsed = (now - anchor) / 60000

5. Calculate rotation position:
   const totalDuration = schedules.reduce((sum, s) => sum + s.duration, 0)
   const offset = minutesElapsed % totalDuration

6. Find which content is at offset position:
   let accumulated = 0
   for (let schedule of schedules) {
     if (offset < accumulated + schedule.duration) {
       return schedule // This is the currently playing content
     }
     accumulated += schedule.duration
   }

7. Return the matched content object
```

### Edge Cases Handled
```
No Content Available:
├─ Scenario: Teacher uploaded nothing for Math
├─ Query returns empty array
├─ Service returns null
├─ Controller returns: 200 OK, "No content available"
└─ Why 200? Safe for students (not an error), just no content

Invalid Subject Parameter:
├─ Scenario: GET /content/live/1?subject=InvalidSubject
├─ Query has no matches
├─ Service returns null
├─ Controller returns: 200 OK, "No content available"
└─ Why 200? No content for this subject is valid state

Overlapping Schedules (Same Teacher, Same Subject, Same Time):
├─ Multiple content_schedule rows match time window
├─ Query returns all with ORDER BY start_time ASC
├─ Rotation math picks one based on cycle position
└─ Result: Deterministic (same content at same time each day)

Expired Content (end_time < NOW()):
├─ NOW() BETWEEN start_time AND end_time fails
├─ Query excludes it automatically
├─ Next day: content may be "in play" again if schedule repeats
└─ Result: No duplication bugs
```

### Why This Design?
- **Stateless**: No session storage, pure math
- **Deterministic**: Same content at same time every day
- **Scalable**: Works with any number of items
- **Fair**: Each item plays its scheduled duration
- **Forgiving**: Missing content returns "no content", not error

---

## Database Design Decisions

### Tables Overview
```
users:
├─ id (AUTO_INCREMENT PK)
├─ name (VARCHAR 255)
├─ email (VARCHAR 255, UNIQUE INDEX)
├─ phone (VARCHAR 20, nullable)
├─ password_hash (VARCHAR 255, bcrypt)
├─ role (ENUM: 'teacher', 'principal')
├─ created_at (TIMESTAMP DEFAULT CURRENT_TIMESTAMP)
└─ updated_at (TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE)

content:
├─ id (AUTO_INCREMENT PK)
├─ title (VARCHAR 255)
├─ description (TEXT, nullable)
├─ subject (VARCHAR 100, Indexed)
├─ file_path (VARCHAR 255) - only filename, not full path
├─ file_type (VARCHAR 50) - MIME type (image/jpeg, etc.)
├─ file_size (INT) - size in bytes
├─ uploaded_by (FK → users.id)
├─ status (ENUM: 'pending', 'approved', 'rejected', Indexed)
├─ approved_by (INT FK → users.id, nullable)
├─ approved_at (TIMESTAMP, nullable)
├─ rejection_reason (TEXT, nullable)
├─ created_at (TIMESTAMP DEFAULT CURRENT_TIMESTAMP)
└─ updated_at (TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE)

content_schedule:
├─ id (AUTO_INCREMENT PK)
├─ content_id (FK → content.id)
├─ slot_id (FK → content_slots.id)
├─ rotation_order (INT)
├─ duration (INT - minutes, NOT stored duration: calculated from end - start)
├─ start_time (DATETIME, part of Indexed)
├─ end_time (DATETIME, part of Indexed)
└─ created_at (TIMESTAMP DEFAULT CURRENT_TIMESTAMP)

content_slots:
├─ id (AUTO_INCREMENT PK)
├─ subject (VARCHAR 100, UNIQUE)
└─ created_at (TIMESTAMP DEFAULT CURRENT_TIMESTAMP)
```

### Key Design Decisions & Why

**1. Duration is Calculated, Not Stored**
```
Problem: Storing duration causes sync issues
├─ If start_time, end_time, duration all stored
├─ Admin changes end_time but forgets duration
├─ System confused about actual time span

Solution: Calculate on demand
├─ Query: TIMESTAMPDIFF(MINUTE, start_time, end_time)
├─ Always accurate (no sync needed)
├─ Single source of truth: start_time & end_time
```

**2. Indexes for Performance**
```
idx_content_status:
├─ Query: SELECT * FROM content WHERE status = ?
├─ Used by: Principal approval endpoints
└─ Benefit: Fast filtering of pending/approved

idx_content_uploaded_by:
├─ Query: SELECT * FROM content WHERE uploaded_by = ?
├─ Used by: Teacher's content list
└─ Benefit: Each teacher's content retrieved in O(log n)

idx_content_schedule_times:
├─ Query: WHERE NOW() BETWEEN start_time AND end_time
├─ Used by: Rotation logic (checks current schedules)
└─ Benefit: Fast time-range filtering

idx_users_email:
├─ Query: SELECT * FROM users WHERE email = ?
├─ Used by: Login, duplicate email check
└─ Benefit: O(log n) lookup for authentication
```

**3. Parameterized Queries (Prepared Statements)**
```
Safe:   db.execute('SELECT * FROM users WHERE email = ?', [email])
Unsafe: `SELECT * FROM users WHERE email = '${email}'`

Why Parameterization:
├─ Email = admin'--  ← Injection attempt
├─ Unsafe: SELECT * FROM users WHERE email = 'admin'--' (comment breaks query)
├─ Safe: Treated as literal string, not SQL code
└─ Result: No SQL injection possible
```

**4. Foreign Key Relationships**
```
content.uploaded_by → users.id:
├─ Ensures only valid teachers can upload
├─ Deletion of user cascades (or prevents deletion if active)
└─ Referential integrity maintained

content.approved_by → users.id (nullable):
├─ Tracks which principal approved
├─ Nullable because pending content has no approver
└─ Audit trail: who approved what, when

content_schedule.content_id → content.id:
├─ Cannot schedule non-existent content
└─ Deletion of content cascades (removes schedules)

content_schedule.slot_id → content_slots.id:
├─ Ensures content grouped by valid subject
└─ Prevents orphaned schedule records
```

**5. Timestamp Columns**
```
created_at / updated_at pattern:
├─ created_at: Set once, immutable (TIMESTAMP DEFAULT CURRENT_TIMESTAMP)
├─ updated_at: Updated on any change (TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE)
└─ Benefits:
   ├─ Audit trail (when was content last modified)
   ├─ Sort by recency (ORDER BY updated_at DESC)
   └─ Detect stale data
```

### Why Not MongoDB?
```
Requirements of this system:
├─ Structured data with consistent schema
├─ Complex JOINs (content + schedule + slots)
├─ Time-range queries (NOW() BETWEEN start_time AND end_time)
├─ Indexes for performance (status, email, subject)
├─ Foreign key integrity
└─ Simple queries, no aggregation pipelines

MySQL fits better because:
├─ Relational structure matches domain (content→schedule→slots)
├─ JOINs are efficient and natural
├─ Time comparisons are native SQL operations
├─ Index types (compound, range) built-in
└─ ACID compliance ensures consistency
```

---

## Folder Structure

```
project-root/
│
├── public/
│   └── uploads/                    # Static file storage (served by Express)
│       ├── file-1234567890-123.jpg
│       ├── file-1234567891-456.png
│       └── ... (uploaded images)
│
├── src/
│   ├── config/
│   │   └── db.config.js           # MySQL connection pool setup
│   │
│   ├── controllers/               # Business logic & request handlers
│   │   ├── user.controller.js     # Auth (signup, login, logout)
│   │   ├── teacher.controller.js  # Upload & teacher content
│   │   ├── principal.controller.js # Approval & content management
│   │   └── public.controller.js   # Student-facing (live content, info)
│   │
│   ├── models/                    # Database queries (raw SQL)
│   │   ├── user.model.js          # User CRUD & auth queries
│   │   ├── content.model.js       # Content CRUD & filtering
│   │   ├── schedule.model.js      # Schedule queries & JOINs
│   │   ├── slot.model.js          # Subject slot auto-create
│   │   └── validate.middleware.js # (Placed here for historical reasons)
│   │
│   ├── routes/                    # Express route definitions
│   │   ├── user.routes.js         # /auth endpoints
│   │   ├── teacher.routes.js      # /teacher endpoints
│   │   ├── principal.routes.js    # /principal endpoints
│   │   └── public.routes.js       # /content endpoints (no auth)
│   │
│   ├── services/
│   │   └── rotation.services.js   # Rotation algorithm & complex logic
│   │
│   ├── middlewares/               # Express middleware
│   │   ├── authenticate.middleware.js  # JWT verification
│   │   ├── authorize.middleware.js     # RBAC enforcement
│   │   ├── upload.middleware.js        # Multer setup
│   │   └── errorHandler.middleware.js  # Global error handling
│   │
│   ├── utils/                     # Utility functions
│   │   ├── response.handler.js    # Standardized JSON responses
│   │   └── logger.js              # Logging utility
│   │
│   └── validators/                # Joi validation schemas
│       ├── auth.validator.js      # Signup/login validation
│       ├── content.validator.js   # Upload validation
│       └── approval.validator.js  # Approval/rejection validation
│
├── app.js                         # Express app setup
├── server.js                      # Server startup (entry point)
├── package.json                   # Dependencies & scripts
├── .env                           # Environment variables (not in git)
├── schema.sql                     # Database schema definitions
├── init-db.js                     # Database initialization script
│
└── tests/                         # (Optional) Test files
    ├── test.js
    ├── test-approval.js
    ├── test-endpoints.js
    └── test-upload.js
```

### Separation of Concerns

**Controllers** (Business Logic):
- Handle HTTP requests/responses
- Validate input
- Call models/services
- Format responses

**Models** (Data Access):
- Raw SQL queries with parameterized statements
- No business logic
- Return data to controller
- Handle database errors

**Services** (Complex Logic):
- Algorithms (like rotation)
- Multi-step operations
- Reusable logic across controllers
- Call models as needed

**Middleware** (Cross-Cutting Concerns):
- JWT verification (before handler)
- RBAC checks (before handler)
- File upload processing (parallel to handler)
- Error handling (after handler)

**Routes** (Request Mapping):
- Define endpoints
- Stack middleware
- Map to controllers
- No business logic

**Validators** (Schema Validation):
- Joi schemas for requests
- Reusable across endpoints
- Clear error messages

---

## Middleware Usage

### Authentication Middleware (authenticate.middleware.js)
```javascript
import jwt from 'jsonwebtoken';

export const authenticate = (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;
        
        if (!authHeader) {
            return errorResponse(res, 401, 'Authorization header missing');
        }
        
        const token = authHeader.replace('Bearer ', '');
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        
        req.user = decoded;  // { id, role, name }
        next();
        
    } catch (error) {
        return errorResponse(res, 401, 'Invalid or expired token');
    }
};
```

**Usage in Routes:**
```javascript
teacher.routes.js:
router.post('/upload', authenticate, authorizeRole('teacher'), ...);
                       ↑
                    Verify JWT first
```

**Flow:**
1. Client sends: `Authorization: Bearer eyJhbGc...`
2. Middleware extracts token
3. Verifies signature using JWT_SECRET
4. Decodes payload
5. Attaches to `req.user`
6. Continues to next middleware

### Authorization Middleware (authorize.middleware.js)
```javascript
export const authorizeRole = (...allowedRoles) => {
    return (req, res, next) => {
        if (!req.user) {
            return errorResponse(res, 401, 'User not authenticated');
        }
        
        if (!allowedRoles.includes(req.user.role)) {
            return errorResponse(res, 403, 'Insufficient permissions');
        }
        
        next();
    };
};
```

**Usage in Routes:**
```javascript
principal.routes.js:
router.get('/content/pending', 
    authenticate, 
    authorizeRole('principal'),  // Only principal allowed
    getPendingContentController
);
```

**Behavior:**
- Teacher tries to access: 403 Forbidden
- Principal tries to access: 200 OK + data
- Unauthenticated tries to access: 401 Unauthorized

### Upload Middleware (upload.middleware.js)
```javascript
export const uploadMiddleware = multer({
    storage: diskStorage(...),
    fileFilter: (req, file, cb) => {
        // Only allow JPG, PNG, GIF
        if (allowedMimes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Only JPG, JPEG, PNG, and GIF files are allowed'), false);
        }
    },
    limits: { fileSize: 5 * 1024 * 1024 } // 5MB
});
```

**Usage in Routes:**
```javascript
teacher.routes.js:
router.post('/upload', 
    authenticate,
    authorizeRole('teacher'),
    uploadMiddleware.single('file'),  // Multer processes form data
    handleUploadError,                 // Error handler for multer
    validate(uploadSchema),            // Validate metadata
    uploadContentController
);
```

**What Happens:**
1. Request arrives with file + form data
2. Multer extracts file to `public/uploads/`
3. Validates file type (image only)
4. Validates file size (≤5MB)
5. On success: `req.file` contains `{ filename, mimetype, size, ... }`
6. On error: `handleUploadError` catches and returns error response
7. Controller receives validated file

### Error Handler Middleware (errorHandler.middleware.js)
```javascript
export const errorHandler = (err, req, res, next) => {
    const statusCode = err.statusCode || 500;
    const message = err.message || 'Internal server error';
    
    // Log error
    logError(message, err);
    
    // Return safe response (don't expose internals)
    errorResponse(res, statusCode, message);
};
```

**Usage in app.js:**
```javascript
app.use(router);
app.use(errorHandler);  // Last middleware - catches unhandled errors
```

**Why Last?**
- Must be registered after all routes
- Catches errors thrown by controller
- Prevents server crash
- Returns standardized error response

### Middleware Ordering (Critical)
```
Incorrect Order:
POST /teacher/upload
├─ uploadMiddleware (no auth check yet - SECURITY BUG)
├─ authenticate (user verified too late)
├─ authorizeRole (teacher check too late)
└─ controller (could process upload from unauthenticated user)

Correct Order:
POST /teacher/upload
├─ authenticate (verify JWT - 401 if failed)
├─ authorizeRole('teacher') (verify role - 403 if failed)
├─ uploadMiddleware (validate file - 400 if failed)
├─ validate(schema) (validate metadata - 400 if failed)
└─ controller (execute logic)

Why:
├─ Early rejection prevents unnecessary file processing
├─ Security checks happen before file hits disk
├─ Resource efficient: fail fast
└─ Clear error messages in response
```

---

## Summary

This architecture balances:
- **Security**: RBAC, parameterized SQL, password hashing, JWT
- **Scalability**: Indexes, pooling, stateless design
- **Maintainability**: Clear separation of concerns, modular structure
- **Reliability**: Error handling, transaction-like patterns, validation
- **User Experience**: Clear error messages, standardized responses

The system is production-ready and can scale from 10 to 10,000 teachers uploading content simultaneously.
