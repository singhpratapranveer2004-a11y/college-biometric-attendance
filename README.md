# College Biometric Attendance System

A comprehensive Progressive Web Application (PWA) for managing student attendance using facial recognition technology. Built with Next.js, MongoDB, and FaceIO for secure, accurate, and efficient attendance tracking.

## 🌟 Features

### 🎓 Student Portal
- **Secure Registration**: Register with enrollment ID, password, and biometric face data
- **Face Recognition**: Mark attendance using facial recognition technology
- **Personal Dashboard**: View attendance history, statistics, and profile information
- **Mobile-Friendly**: Responsive design that works on all devices
- **Offline Support**: View cached data when offline

### 👨‍🏫 Faculty Portal
- **Session Management**: Start and manage attendance sessions in real-time
- **Live Attendance**: Monitor students marking attendance during sessions
- **Comprehensive Reports**: Advanced analytics with filtering and date selection
- **Data Export**: Export attendance data in CSV format
- **Student Analytics**: View detailed student attendance patterns

### 🔐 Security Features
- **Biometric Authentication**: Secure face recognition using FaceIO API
- **Password Hashing**: Secure password storage with bcrypt
- **Session Management**: JWT-based authentication with NextAuth.js
- **Input Validation**: Server-side and client-side data validation
- **HTTPS Support**: Secure data transmission

### 📱 Progressive Web App
- **Installable**: Install on mobile devices and desktops
- **Offline Capabilities**: Service worker for offline functionality
- **Push Notifications**: Real-time attendance notifications
- **Background Sync**: Sync data when connection is restored
- **App-like Experience**: Native app feel with web technologies

## 🚀 Technology Stack

### Frontend
- **Next.js 15**: React framework with App Router
- **TypeScript**: Type-safe development
- **Tailwind CSS**: Utility-first CSS framework
- **Lucide React**: Modern icon library
- **React Hook Form**: Form handling and validation

### Backend
- **Next.js API Routes**: Serverless API endpoints
- **MongoDB**: Document database with Mongoose ODM
- **NextAuth.js**: Authentication framework
- **bcryptjs**: Password hashing

### Biometric Integration
- **FaceIO API**: Facial recognition service
- **Camera API**: Browser camera access for face scanning

### PWA Features
- **Service Worker**: Offline functionality and caching
- **Web App Manifest**: App installation and configuration
- **Background Sync**: Retry failed requests when online

## 📋 Prerequisites

Before running the application, ensure you have:

- **Node.js** (v18 or higher)
- **npm** or **yarn** package manager
- **MongoDB** database (local or MongoDB Atlas)
- **FaceIO Account** for biometric features

## ⚙️ Installation & Setup

### 1. Current Status

✅ **Ready to Run in Demo Mode**
- The application is configured and ready to run
- Demo mode simulates all biometric features
- No external services required for testing

⚠️  **For Production Setup**
- MongoDB Atlas setup required (5 minutes) - See `setup-mongodb.md`
- FaceIO account setup required (5 minutes) - See `setup-faceio.md`

### 2. Quick Start (Demo Mode)

```bash
# Install dependencies (if not already done)
npm install

# Start the application
npm run dev

# Open browser to http://localhost:3000
```

### 3. Full Production Setup

### Install Dependencies
```bash
npm install
# or
yarn install
```

### 3. Environment Configuration
Create a `.env.local` file in the root directory:

```env
# Database Configuration
MONGODB_URI=your_mongodb_connection_string

# Authentication
NEXTAUTH_SECRET=your_nextauth_secret_key
NEXTAUTH_URL=http://localhost:3000

# FaceIO API (Get from https://faceio.net/console)
NEXT_PUBLIC_FACEIO_APP_ID=your_faceio_app_id

# Application Info
NEXT_PUBLIC_APP_NAME="College Biometric Attendance System"
NEXT_PUBLIC_APP_VERSION="1.0.0"
```

### 4. Database Setup

#### Option A: Local MongoDB
1. Install MongoDB locally
2. Start MongoDB service
3. Update `MONGODB_URI` to: `mongodb://localhost:27017/college-attendance`

#### Option B: MongoDB Atlas (Recommended)
1. Create account at [MongoDB Atlas](https://www.mongodb.com/atlas)
2. Create a new cluster
3. Get connection string and update `MONGODB_URI`

### 5. FaceIO Setup
1. Sign up at [FaceIO](https://faceio.net/)
2. Create a new application in the console
3. Copy the App ID to `NEXT_PUBLIC_FACEIO_APP_ID`
4. Configure domain whitelist in FaceIO console

### 6. Run the Application
```bash
# Development mode
npm run dev
# or
yarn dev

# Production build
npm run build
npm start
```

The application will be available at `http://localhost:3000`

## 🎯 Usage Guide

### For Students
1. **Register**: Create account with enrollment ID and face biometrics
2. **Login**: Sign in with enrollment ID and password
3. **Mark Attendance**: Scan face when faculty starts session
4. **View History**: Check attendance records and statistics

### For Faculty
1. **Register**: Create account with employee ID
2. **Login**: Access faculty portal
3. **Start Session**: Begin attendance session for students
4. **Monitor**: Watch students mark attendance in real-time
5. **Generate Reports**: View analytics and export data

## 🚀 Deployment

### Vercel (Recommended)
1. Push code to GitHub repository
2. Connect repository to Vercel
3. Add environment variables in Vercel dashboard
4. Deploy automatically

### Other Platforms
- **Netlify**: Configure build settings and environment variables
- **Railway**: Deploy with database included
- **DigitalOcean App Platform**: Container-based deployment

## 📱 PWA Installation

### Mobile Devices (Android/iOS)
1. Open the app in Chrome/Safari
2. Tap "Add to Home Screen" when prompted
3. Or use browser menu > "Install App"

### Desktop
1. Look for install icon in browser address bar
2. Click and select "Install"
3. App will appear in your applications

## 🔒 Security Considerations

- **Face Data**: Stored securely using FaceIO's encrypted tokens
- **Passwords**: Hashed using bcrypt with salt rounds
- **Sessions**: JWT tokens with secure configurations
- **HTTPS**: Always use HTTPS in production
- **Input Validation**: All inputs validated on client and server
- **Database**: Use MongoDB Atlas with authentication

## 🐛 Troubleshooting

### Common Issues

**FaceIO not working:**
- Check if camera permissions are granted
- Ensure good lighting conditions
- Verify FaceIO App ID configuration

**Database connection errors:**
- Verify MongoDB URI is correct
- Check if MongoDB Atlas IP whitelist includes your IP
- Ensure database user has proper permissions

**PWA not installing:**
- Check if HTTPS is enabled
- Verify manifest.json is accessible
- Ensure service worker is registered

## 📄 License

This project is licensed under the MIT License.

---

**Made with ❤️ for Educational Institutions**
