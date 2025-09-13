import mongoose from 'mongoose';

const MONGODB_URI = process.env.MONGODB_URI!;

// During build time or when MONGODB_URI is not available, use a dummy URI
if (!MONGODB_URI) {
  if (process.env.NODE_ENV === 'development' || process.env.NEXT_PHASE === 'phase-production-build') {
    console.warn('⚠️  MONGODB_URI not found, using fallback for build/development');
  } else {
    throw new Error('Please define the MONGODB_URI environment variable inside .env.local');
  }
}

/**
 * Global is used here to maintain a cached connection across hot reloads
 * in development. This prevents connections growing exponentially
 * during API Route usage.
 */
let cached = (global as any).mongoose;

if (!cached) {
  cached = (global as any).mongoose = { conn: null, promise: null };
}

async function dbConnect() {
  // Skip database connection if explicitly disabled or during build time
  if (process.env.SKIP_DB_CONNECT === 'true' || 
      (!MONGODB_URI && (process.env.NEXT_PHASE === 'phase-production-build' || process.env.NODE_ENV === 'test'))) {
    console.warn('⚠️  Skipping database connection (SKIP_DB_CONNECT=true or build phase)');
    return null;
  }

  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    const opts = {
      bufferCommands: false,
    };

    if (!MONGODB_URI) {
      throw new Error('MONGODB_URI is required but not provided');
    }

    cached.promise = mongoose.connect(MONGODB_URI, opts).then((mongoose) => {
      console.log('✅ Connected to MongoDB successfully');
      return mongoose;
    }).catch((error) => {
      console.error('❌ MongoDB connection failed:', error.message);
      cached.promise = null; // Reset promise to allow retry
      throw error;
    });
  }
  cached.conn = await cached.promise;
  return cached.conn;
}

export default dbConnect;
