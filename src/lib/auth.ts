import { NextAuthOptions } from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import { MongoDBAdapter } from '@next-auth/mongodb-adapter';
import { MongoClient } from 'mongodb';
import dbConnect from './db';
import Student from '@/models/Student';
import Faculty from '@/models/Faculty';
import { UserType } from '@/types';

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI && process.env.NODE_ENV !== 'development') {
  throw new Error('Please define the MONGODB_URI environment variable');
}

const client = MONGODB_URI ? new MongoClient(MONGODB_URI) : null;
const clientPromise = client ? client.connect() : Promise.resolve(null);

export const authOptions: NextAuthOptions = {
  ...(clientPromise && { adapter: MongoDBAdapter(clientPromise as any) }),
  providers: [
    CredentialsProvider({
      id: 'credentials',
      name: 'Credentials',
      credentials: {
        id: { label: 'ID', type: 'text' },
        password: { label: 'Password', type: 'password' },
        userType: { label: 'User Type', type: 'text' }
      },
      async authorize(credentials) {
        console.log('🔐 Starting authentication for:', { id: credentials?.id, userType: credentials?.userType });
        
        if (!credentials?.id || !credentials?.password || !credentials?.userType) {
          console.error('❌ Missing credentials:', { 
            hasId: !!credentials?.id, 
            hasPassword: !!credentials?.password, 
            hasUserType: !!credentials?.userType 
          });
          throw new Error('Please provide all required fields');
        }

        await dbConnect();
        console.log('✅ Database connected successfully');

        try {
          let user = null;
          let userType: UserType = credentials.userType as UserType;
          const uppercaseId = credentials.id.toUpperCase();

          console.log('🔍 Searching for user:', { userType, uppercaseId });

          if (userType === 'student') {
            user = await Student.findOne({ enroll_id: uppercaseId });
            console.log('👨‍🎓 Student search result:', { found: !!user, enrollId: uppercaseId });
          } else if (userType === 'faculty') {
            user = await Faculty.findOne({ employee_id: uppercaseId });
            console.log('👨‍🏫 Faculty search result:', { found: !!user, employeeId: uppercaseId, userId: user?._id });
          } else {
            console.error('❌ Invalid user type:', userType);
            throw new Error('Invalid user type');
          }

          if (!user) {
            console.error('❌ User not found:', { userType, id: uppercaseId });
            throw new Error(`${userType === 'student' ? 'Student' : 'Faculty'} with this ID not found. Please check your ${userType === 'student' ? 'enrollment' : 'employee'} ID or register first.`);
          }

          console.log('✅ User found:', { 
            id: user._id, 
            name: user.name, 
            hasComparePassword: typeof user.comparePassword === 'function'
          });

          // Check if comparePassword method exists
          if (typeof user.comparePassword !== 'function') {
            console.error('❌ comparePassword method not available on user model');
            throw new Error('Authentication system error. Please contact support.');
          }

          const isPasswordValid = await user.comparePassword(credentials.password);
          console.log('🔑 Password validation result:', { isValid: isPasswordValid });
          
          if (!isPasswordValid) {
            console.error('❌ Invalid password for user:', { userType, id: uppercaseId });
            throw new Error('Invalid password. Please check your password and try again.');
          }

          const authResult = {
            id: user._id.toString(),
            name: user.name,
            email: userType === 'student' ? user.enroll_id : user.employee_id,
            userType: userType,
            userId: userType === 'student' ? user.enroll_id : user.employee_id
          };

          console.log('✅ Authentication successful:', { 
            userId: authResult.userId, 
            userType: authResult.userType,
            name: authResult.name
          });

          return authResult;
        } catch (error: any) {
          console.error('❌ Authentication error:', error);
          throw new Error(error.message || 'Authentication failed');
        }
      }
    })
  ],
  callbacks: {
    async jwt({ token, user }) {
      // First time JWT callback is called, user object is available
      if (user) {
        token.userType = (user as any).userType;
        token.userId = (user as any).userId;
        token.id = user.id;
        console.log('JWT callback - user data:', { userType: token.userType, userId: token.userId, id: token.id });
      }
      return token;
    },
    async session({ session, token }) {
      // Send properties to the client
      if (token && session.user) {
        session.user.id = token.id as string;
        session.user.userType = token.userType as UserType;
        session.user.userId = token.userId as string;
        console.log('Session callback - session data:', {
          id: session.user.id,
          userType: session.user.userType,
          userId: session.user.userId,
          name: session.user.name
        });
      } else {
        console.log('Session callback - missing token or user:', { token: !!token, user: !!session.user });
      }
      return session;
    },
    async signIn({ user, account, profile, email, credentials }) {
      console.log('SignIn callback triggered:', { 
        userId: user?.id, 
        userType: (user as any)?.userType,
        userName: user?.name,
        userEmail: user?.email
      });
      return true; // Allow sign in
    }
  },
  pages: {
    signIn: '/auth/signin',
    signUp: '/auth/signup'
  },
  session: {
    strategy: 'jwt',
    maxAge: 24 * 60 * 60 // 24 hours
  },
  jwt: {
    maxAge: 24 * 60 * 60 // 24 hours
  },
  secret: process.env.NEXTAUTH_SECRET
};
