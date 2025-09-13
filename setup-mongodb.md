# MongoDB Setup Instructions

Since MongoDB is not installed locally, you have two options:

## Option 1: MongoDB Atlas (Recommended - Cloud Database)

1. Go to [MongoDB Atlas](https://www.mongodb.com/atlas/database)
2. Create a free account
3. Create a new cluster (free tier M0 Sandbox is sufficient)
4. Create a database user:
   - Username: `college-app-user`
   - Password: Generate a secure password
5. Add your IP address to the IP Access List (or use 0.0.0.0/0 for development)
6. Get your connection string from the "Connect" button
7. Update `.env.local` file with your connection string:
   ```
   MONGODB_URI=mongodb+srv://college-app-user:YOUR_PASSWORD@cluster0.xxxxx.mongodb.net/college-attendance?retryWrites=true&w=majority
   ```

## Option 2: Install MongoDB Locally

### For Windows:
1. Download MongoDB Community Server from [MongoDB Download Center](https://www.mongodb.com/try/download/community)
2. Install MongoDB
3. Start MongoDB service
4. Use the local connection string:
   ```
   MONGODB_URI=mongodb://localhost:27017/college-attendance
   ```

## Quick Setup with Atlas (5 minutes)

1. Visit: https://account.mongodb.com/account/register
2. Create account with Google/GitHub or email
3. Choose "Shared" (free) tier
4. Select a cloud provider and region closest to you
5. Create cluster (takes 3-5 minutes)
6. Go to "Database Access" → "Add New Database User"
7. Go to "Network Access" → "Add IP Address" → "Allow Access from Anywhere"
8. Go to "Database" → "Connect" → "Connect your application"
9. Copy the connection string and update `.env.local`

After setting up MongoDB, restart the development server:
```bash
npm run dev
```
