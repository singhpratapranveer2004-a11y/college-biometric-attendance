# Development Setup Guide

This guide will help you set up and continue development of the College Biometric Attendance System.

## Current Status ✅

The application is currently configured with:
- ✅ Next.js 15 with TypeScript
- ✅ Tailwind CSS for styling
- ✅ Authentication system with NextAuth.js
- ✅ Demo mode for FaceIO (facial recognition)
- ✅ PWA configuration
- ✅ Database models and API routes
- ⚠️  MongoDB connection (needs setup)
- ⚠️  FaceIO integration (needs real App ID)

## Quick Start (Demo Mode)

1. **Run the application in demo mode:**
   ```bash
   npm run dev
   ```

2. **Access the application:**
   - Open: http://localhost:3000
   - The app runs in demo mode with simulated features

## Full Setup (Production Ready)

### 1. Database Setup (Choose One)

#### Option A: MongoDB Atlas (Recommended)
Follow instructions in `setup-mongodb.md` to set up MongoDB Atlas (5 minutes).

#### Option B: Local MongoDB
```bash
# Download and install MongoDB Community Server
# Start MongoDB service
# Update .env.local with: MONGODB_URI=mongodb://localhost:27017/college-attendance
```

### 2. FaceIO Setup
Follow instructions in `setup-faceio.md` to set up facial recognition (5 minutes).

### 3. Initialize Database
After setting up MongoDB:
```bash
# Test connection
node test-db-connection.js

# Initialize database indexes
node init-database.js

# Enable database connection
# In .env.local, set: SKIP_DB_CONNECT=false
```

## Project Structure

```
src/
├── app/                    # Next.js App Router
│   ├── api/               # API routes
│   │   ├── auth/         # Authentication endpoints
│   │   ├── faculty/      # Faculty-specific endpoints
│   │   └── student/      # Student-specific endpoints
│   ├── auth/             # Authentication pages
│   ├── faculty/          # Faculty dashboard pages
│   ├── student/          # Student dashboard pages
│   └── layout.tsx        # Root layout
├── components/           # React components
│   ├── auth/            # Authentication components
│   ├── faculty/         # Faculty-specific components
│   ├── student/         # Student-specific components
│   └── ui/              # Reusable UI components
├── lib/                 # Utilities and configurations
│   ├── auth.ts          # NextAuth configuration
│   ├── db.ts           # Database connection
│   └── faceio.ts       # FaceIO service
├── models/             # Mongoose schemas
│   ├── Student.ts
│   ├── Faculty.ts
│   ├── AttendanceSession.ts
│   └── AttendanceRecord.ts
└── types/              # TypeScript type definitions
```

## Key Features

### 🎓 Student Features
- Register with enrollment ID and biometric face
- Mark attendance using facial recognition
- View attendance history and analytics
- Mobile-friendly interface

### 👨‍🏫 Faculty Features
- Start and manage attendance sessions
- Real-time attendance monitoring
- Generate and export reports
- Student analytics dashboard

### 🔐 Security Features
- Biometric authentication via FaceIO
- Password hashing with bcrypt
- JWT-based sessions
- Input validation and sanitization

### 📱 PWA Features
- Installable on mobile/desktop
- Offline capability
- Service worker for caching
- Native app-like experience

## API Endpoints

### Authentication
- `POST /api/auth/register/student` - Student registration
- `POST /api/auth/register/faculty` - Faculty registration
- `GET/POST /api/auth/[...nextauth]` - NextAuth endpoints

### Faculty
- `GET /api/faculty/dashboard` - Dashboard data
- `POST /api/faculty/attendance/start` - Start session
- `POST /api/faculty/attendance/end` - End session
- `GET /api/faculty/reports` - Get reports
- `GET /api/faculty/reports/export` - Export data

### Student
- `GET /api/student/dashboard` - Dashboard data
- `POST /api/faculty/attendance/mark` - Mark attendance

## Development Commands

```bash
# Start development server
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Run linting
npm run lint

# Test database connection
node test-db-connection.js

# Initialize database
node init-database.js
```

## Environment Variables

Required variables in `.env.local`:

```env
# Database
MONGODB_URI=your_mongodb_connection_string

# Authentication
NEXTAUTH_SECRET=your_secret_key
NEXTAUTH_URL=http://localhost:3000

# FaceIO
NEXT_PUBLIC_FACEIO_APP_ID=your_faceio_app_id

# Application
NEXT_PUBLIC_APP_NAME="College Biometric Attendance System"
NEXT_PUBLIC_APP_VERSION="1.0.0"

# Development
SKIP_DB_CONNECT=false
```

## Troubleshooting

### Common Issues

1. **MongoDB Connection Errors**
   - Ensure MongoDB URI is correct
   - Check IP whitelist in MongoDB Atlas
   - Verify database user permissions

2. **FaceIO Not Working**
   - Check if App ID is correctly set
   - Ensure camera permissions are granted
   - Verify domain is whitelisted in FaceIO console

3. **Build Errors**
   - Run `npm install` to ensure all dependencies
   - Check TypeScript errors with `npm run lint`

4. **Authentication Issues**
   - Verify NEXTAUTH_SECRET is set
   - Check database connection for user lookup

## Next Steps

1. **Set up MongoDB** (if not done)
2. **Set up FaceIO** (if not done)  
3. **Test all features** with real data
4. **Deploy to production** (Vercel recommended)
5. **Set up monitoring** and analytics

## Support

- Check existing documentation in the project root
- Review setup guides: `setup-mongodb.md`, `setup-faceio.md`
- Test connections with provided scripts
- Check console logs for detailed error messages
