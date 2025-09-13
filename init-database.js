const mongoose = require('mongoose');
require('dotenv').config({ path: '.env.local' });

const MONGODB_URI = process.env.MONGODB_URI;

async function initializeDatabase() {
  try {
    if (!MONGODB_URI) {
      throw new Error('MONGODB_URI environment variable is not set');
    }

    console.log('🔗 Connecting to MongoDB...');
    await mongoose.connect(MONGODB_URI);
    console.log('✅ Connected to MongoDB successfully');

    // Create indexes for better performance
    const db = mongoose.connection.db;
    
    console.log('📊 Creating database indexes...');
    
    // Students collection indexes
    await db.collection('students').createIndex({ enroll_id: 1 }, { unique: true });
    await db.collection('students').createIndex({ face_id: 1 });
    await db.collection('students').createIndex({ department: 1 });
    
    // Faculty collection indexes
    await db.collection('faculties').createIndex({ employee_id: 1 }, { unique: true });
    
    // Attendance sessions collection indexes
    await db.collection('attendancesessions').createIndex({ faculty_id: 1 });
    await db.collection('attendancesessions').createIndex({ subject: 1 });
    await db.collection('attendancesessions').createIndex({ start_time: 1 });
    await db.collection('attendancesessions').createIndex({ is_active: 1 });
    
    // Attendance records collection indexes
    await db.collection('attendancerecords').createIndex({ student_id: 1 });
    await db.collection('attendancerecords').createIndex({ session_id: 1 });
    await db.collection('attendancerecords').createIndex({ timestamp: 1 });
    await db.collection('attendancerecords').createIndex({ student_id: 1, session_id: 1 }, { unique: true });
    
    console.log('✅ Database indexes created successfully');
    
    // Check collections
    const collections = await db.listCollections().toArray();
    console.log('📚 Available collections:', collections.map(c => c.name));
    
    console.log('🎉 Database initialization completed successfully!');
    
  } catch (error) {
    console.error('❌ Database initialization failed:', error.message);
    
    if (error.message.includes('ENOTFOUND')) {
      console.error('\n🔍 DNS Resolution Issue:');
      console.error('- Check your internet connection');
      console.error('- Verify the MongoDB Atlas cluster URL is correct');
      console.error('- Ensure your IP is whitelisted in MongoDB Atlas Network Access');
    }
    
    if (error.message.includes('authentication failed')) {
      console.error('\n🔍 Authentication Issue:');
      console.error('- Verify username and password are correct');
      console.error('- Check if user has proper database permissions');
    }
    
    process.exit(1);
  } finally {
    await mongoose.disconnect();
    console.log('🔐 Disconnected from MongoDB');
  }
}

// Run the initialization
initializeDatabase();
