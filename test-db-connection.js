const mongoose = require('mongoose');
require('dotenv').config({ path: '.env.local' });

const MONGODB_URI = process.env.MONGODB_URI;

console.log('Testing MongoDB connection...');
console.log('MongoDB URI format:', MONGODB_URI ? MONGODB_URI.replace(/\/\/([^:]+):([^@]+)@/, '//[username]:[password]@') : 'NOT SET');

async function testConnection() {
  try {
    if (!MONGODB_URI) {
      throw new Error('MONGODB_URI environment variable is not set');
    }

    console.log('Attempting to connect to MongoDB...');
    
    const connection = await mongoose.connect(MONGODB_URI, {
      bufferCommands: false,
    });

    console.log('✅ Successfully connected to MongoDB');
    console.log('Database name:', connection.connection.db.databaseName);
    console.log('Connection state:', connection.connection.readyState); // 1 = connected
    
    // Test a simple operation
    const collections = await connection.connection.db.listCollections().toArray();
    console.log('Available collections:', collections.map(c => c.name));

    await mongoose.disconnect();
    console.log('✅ Connection test completed successfully');
    
  } catch (error) {
    console.error('❌ MongoDB connection failed:');
    console.error('Error message:', error.message);
    console.error('Error code:', error.code);
    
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
  }
}

testConnection();
