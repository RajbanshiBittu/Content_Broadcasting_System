# Content Broadcasting System

A production-grade Node.js backend system for managing educational content distribution with role-based access control, content scheduling, and automated approval workflows.

## 📋 Table of Contents
- [Overview](#overview)
- [Tech Stack](#tech-stack)
- [Quick Start](#quick-start)
- [Project Structure](#project-structure)
- [API Overview](#api-overview)
- [Environment Configuration](#environment-configuration)
- [Documentation](#documentation)

## 🎯 Overview

The **Content Broadcasting System** is designed for educational institutions to manage multi-teacher content delivery with principal-level approval and rotation-based scheduling. Key features:

- **Role-Based Access Control (RBAC)**: Three user roles (User, Teacher, Principal) with distinct permissions
- **Content Upload & Approval Workflow**: Teachers upload content → Principal reviews → Automatic scheduling
- **Rotation-Based Delivery**: Content plays on rotation during scheduled time windows
- **JWT Authentication**: Secure token-based authentication with configurable expiration
- **Rate Limiting**: Production-grade rate limiting for auth, uploads, and approval operations
- **File Handling**: Secure file upload with MIME-type validation and size limits
- **Error Handling**: Comprehensive error handling with consistent response formats

## 🛠️ Tech Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| **Runtime** | Node.js | 18.x+ |
| **Framework** | Express.js | 5.2.1 |
| **Database** | MySQL | 8.0+ |
| **ORM/Query** | mysql2 | 3.22.2 |
| **Authentication** | JWT | 9.0.3 |
| **Password Hashing** | bcrypt | 6.0.0 |
| **File Upload** | Multer | 2.1.1 |
| **Validation** | Joi | 18.1.2 |
| **Rate Limiting** | express-rate-limit | 8.4.1 |
| **CORS** | cors | 2.8.6 |
| **Environment** | dotenv | 17.4.2 |
| **Dev Tools** | nodemon | 3.1.14 |

## 🚀 Quick Start

### Prerequisites
- **Node.js** 18.x or higher
- **MySQL** 8.0 or higher
- **npm** or **yarn**

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd Content_Broadcasting_System
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables**
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

4. **Initialize the database**
   ```bash
   mysql -u root -p < schema.sql
   # Or use your database connection string
   ```

5. **Start the server**
   ```bash
   # Development (with hot reload)
   npm run dev

   # Production
   npm start
   ```

The server will start on the port specified in your `.env` file (default: `3000`).

## 📁 Project Structure

```
Content_Broadcasting_System/
├── src/
│   ├── config/              # Database and app configuration
│   │   └── db.config.js     # MySQL connection pool setup
│   │
│   ├── controllers/         # Business logic layer
│   │   ├── teacher.controller.js      # Content upload & management
│   │   ├── principal.controller.js    # Content approval workflow
│   │   ├── public.controller.js       # Live content delivery
│   │   └── user.controller.js         # Auth (login/register)
│   │
│   ├── models/              # Data access layer
│   │   ├── user.model.js          # User queries
│   │   ├── content.model.js       # Content CRUD operations
│   │   ├── schedule.model.js      # Schedule queries
│   │   ├── slot.model.js          # Subject slot management
│   │   └── validate.middleware.js # Joi validation handler
│   │
│   ├── routes/              # API endpoints
│   │   ├── user.routes.js       # Auth routes (/register, /login)
│   │   ├── teacher.routes.js    # Teacher routes (/upload, /content)
│   │   ├── principal.routes.js  # Principal routes (/content/pending, /content/:id/status)
│   │   └── public.routes.js     # Public routes (/content/live, /content/:id/info)
│   │
│   ├── middlewares/         # Request processing
│   │   ├── authenticate.middleware.js  # JWT verification
│   │   ├── authorize.middleware.js     # Role-based access control
│   │   ├── upload.middleware.js        # Multer file handling
│   │   ├── rateLimit.middleware.js     # Rate limiting policies
│   │   └── errorHandler.middleware.js  # Global error handling
│   │
│   ├── services/            # Business logic (reusable)
│   │   └── rotation.services.js # Content rotation algorithm
│   │
│   ├── validators/          # Joi validation schemas
│   │   ├── auth.validator.js      # Login/Register validation
│   │   ├── content.validator.js   # Upload metadata validation
│   │   └── approval.validator.js  # Approval request validation
│   │
│   └── utils/               # Helper functions
│       ├── logger.js        # Logging utilities
│       └── response.handler.js # Standardized response formatting
│
├── public/
│   └── uploads/             # User-uploaded files directory
│
├── tests/                   # Test files
│   ├── test.js
│   ├── test-endpoints.js
│   ├── test-approval.js
│   └── test-upload.js
│
├── app.js                   # Express app initialization
├── server.js                # Server entry point
├── schema.sql               # Database schema
├── package.json             # Dependencies
└── .env.example             # Environment variables template
```

## 🔌 API Overview

### Authentication Endpoints
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/v1/user/register` | None | Create new user account |
| `POST` | `/api/v1/user/login` | None | Login and get JWT token |
| `POST` | `/api/v1/user/logout` | JWT | Logout (optional) |

### Teacher Endpoints
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `POST` | `/api/v1/teacher/upload` | JWT + Teacher | Upload content with schedule |
| `GET` | `/api/v1/teacher/content` | JWT + Teacher | Get teacher's content history |

### Principal Endpoints
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/v1/principal/content/pending` | JWT + Principal | Get pending approval queue |
| `GET` | `/api/v1/principal/content` | JWT + Principal | Get all content with filters |
| `PATCH` | `/api/v1/principal/content/:id/status` | JWT + Principal | Approve or reject content |

### Public Endpoints
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| `GET` | `/api/v1/content/live/:teacherId?subject=X` | None | Get current live content |
| `GET` | `/api/v1/content/:contentId/info` | None | Get content metadata |

## 🔐 Environment Configuration

Create a `.env` file in the root directory with the following variables:

```bash
# Server
PORT=3000
NODE_ENV=development

# Database
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=content_broadcasting_db

# JWT
JWT_SECRET=your_super_secret_jwt_key_change_in_production
JWT_EXPIRY=24h

# File Upload
UPLOAD_DIR=public/uploads
MAX_FILE_SIZE=5242880  # 5MB in bytes

# Rate Limiting (optional)
RATE_LIMIT_WINDOW_MS=900000  # 15 minutes
RATE_LIMIT_MAX_REQUESTS=100

# Logging
LOG_LEVEL=info
```

### Example `.env.example`
```bash
PORT=3000
NODE_ENV=development

DB_HOST=localhost
DB_USER=root
DB_PASSWORD=password
DB_NAME=content_broadcasting_db

JWT_SECRET=your_jwt_secret_here
JWT_EXPIRY=24h

UPLOAD_DIR=public/uploads
MAX_FILE_SIZE=5242880

LOG_LEVEL=info
```

## 📚 Documentation

For comprehensive documentation including system architecture, database design, authentication flows, and production considerations, see:

- **[BACKEND_DOCUMENTATION.md](./BACKEND_DOCUMENTATION.md)** - Complete system documentation
  - System Architecture & Design Patterns
  - API Design & Error Handling
  - Database Design & Optimization
  - Authentication & Authorization
  - File Upload Handling & Security
  - Scalability & Production Readiness
  - Real-world Edge Cases
  - Content Scheduling System

## 🏗️ Architecture Highlights

### Layered Architecture
```
Routes (Express)
    ↓
Middleware (Auth, Validation, Rate Limit)
    ↓
Controllers (Business Logic Orchestration)
    ↓
Services (Reusable Business Logic)
    ↓
Models (Data Access Layer)
    ↓
Database (MySQL)
```

### Request Lifecycle Example
```
POST /api/v1/teacher/upload
├─ globalLimiter (rate limit check)
├─ uploadLimiter (teacher-specific limit)
├─ authMiddleware (JWT verification)
├─ authorizeRole('teacher') (role check)
├─ uploadMiddleware.single('file') (file validation)
├─ handleUploadError (multer error handling)
├─ validate(contentValidators.upload) (schema validation)
└─ uploadContentController (business logic)
```

## 🔒 Security Features

- **JWT Authentication**: Stateless token-based auth with expiration
- **Password Hashing**: bcrypt with salt rounds for password security
- **Input Validation**: Joi schemas for all request data
- **File Upload Validation**: MIME-type checking and size limits
- **Role-Based Access Control**: Fine-grained permission control
- **Rate Limiting**: Prevent brute-force and abuse attacks
- **SQL Injection Prevention**: Parameterized queries throughout
- **CORS Configuration**: Controlled cross-origin access

## 🧪 Testing

Run the test suites:

```bash
# Run all tests
npm test

# Run specific test file
npm test -- tests/test-endpoints.js
```

## 📊 Performance Considerations

- **Database Indexes**: Optimized on frequently queried columns
- **Connection Pooling**: Configured for efficient resource usage
- **Rate Limiting**: Multiple tiers for different operation types
- **File Handling**: Size limits and efficient storage strategy

## 🤝 Contributing

1. Create a feature branch (`git checkout -b feature/your-feature`)
2. Make your changes
3. Run tests to ensure compatibility
4. Commit with clear messages
5. Push to your branch
6. Create a Pull Request

## 📖 Additional Resources

- **API Testing**: Use Postman or curl with examples in BACKEND_DOCUMENTATION.md
- **Database**: Schema and relationships documented in BACKEND_DOCUMENTATION.md
- **Troubleshooting**: Common issues and solutions in BACKEND_DOCUMENTATION.md

## 📝 License

ISC

## 👤 Author

Your Name / Team Name

---

**For complete technical documentation, see [BACKEND_DOCUMENTATION.md](./BACKEND_DOCUMENTATION.md)**
