import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import Student from '@/models/Student';
import { ApiResponse } from '@/types';

export async function POST(req: NextRequest) {
  console.log('👨‍🎓 Student registration API called');
  
  try {
    const body = await req.json();
    console.log('📝 Request body received:', { 
      hasFullName: !!body.fullName,
      hasName: !!body.name, 
      hasEnrollId: !!body.enroll_id, 
      hasPassword: !!body.password,
      hasFaceToken: !!body.face_token,
      enrollId: body.enroll_id || body.ID
    });
    
    // Support both fullName/name and enroll_id/ID for flexibility
    const fullName = body.fullName || body.name;
    const enrollId = body.enroll_id || body.ID;
    const { password, face_token } = body;

    // Validation
    if (!fullName || !enrollId || !password) {
      console.error('❌ Missing required fields:', { 
        hasFullName: !!fullName, 
        hasEnrollId: !!enrollId, 
        hasPassword: !!password 
      });
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'Full name, enrollment ID, and password are required'
      }, { status: 400 });
    }

    if (password.length < 6) {
      console.error('❌ Password too short:', password.length);
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'Password must be at least 6 characters long'
      }, { status: 400 });
    }

    console.log('✅ Validation passed, connecting to database...');
    
    try {
      await dbConnect();
      console.log('✅ Database connected successfully');
    } catch (dbError: any) {
      console.error('❌ Database connection failed:', dbError.message);
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'Database connection failed. Please try again later.'
      }, { status: 503 });
    }

    const upperEnrollId = enrollId.toUpperCase();
    console.log('🔍 Checking for existing student with ID:', upperEnrollId);

    // Check if student already exists
    const existingStudent = await Student.findOne({ 
      enroll_id: upperEnrollId 
    });

    if (existingStudent) {
      console.error('❌ Student already exists:', { 
        existingId: existingStudent.enroll_id,
        existingName: existingStudent.name 
      });
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'Student ID already exists. Please use a different enrollment ID or sign in instead.'
      }, { status: 409 });
    }

    console.log('✅ No existing student found, creating new student...');

    // Create new student
    const studentData = {
      name: fullName.trim(),
      enroll_id: upperEnrollId,
      password,
      face_token: face_token || null
    };

    console.log('📝 Creating student with data:', { 
      name: studentData.name,
      enroll_id: studentData.enroll_id,
      hasFaceToken: !!studentData.face_token,
      passwordLength: studentData.password.length
    });

    const student = new Student(studentData);
    
    console.log('💾 Saving student to database...');
    await student.save();
    console.log('✅ Student saved successfully with ID:', student._id);

    const response = {
      success: true,
      message: 'Student registered successfully',
      data: {
        id: student._id,
        fullName: student.name,
        name: student.name, // Support both for compatibility
        ID: student.enroll_id,
        enroll_id: student.enroll_id, // Support both for compatibility
        face_registered: !!student.face_token
      }
    };

    console.log('✅ Registration successful, returning response:', response);
    
    return NextResponse.json<ApiResponse>(response, { status: 201 });

  } catch (error: any) {
    console.error('❌ Student registration error:', {
      message: error.message,
      code: error.code,
      name: error.name,
      stack: error.stack
    });
    
    // Handle specific MongoDB errors
    if (error.code === 11000) {
      console.error('❌ Duplicate key error - student already exists');
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'Student ID already exists. Please use a different enrollment ID or sign in instead.'
      }, { status: 409 });
    }

    // Handle validation errors from Mongoose
    if (error.name === 'ValidationError') {
      console.error('❌ Mongoose validation error:', error.errors);
      const messages = Object.values(error.errors).map((err: any) => err.message);
      return NextResponse.json<ApiResponse>({
        success: false,
        error: messages[0] || 'Validation failed'
      }, { status: 400 });
    }

    // Handle database connection errors
    if (error.message?.includes('connection') || error.message?.includes('connect')) {
      console.error('❌ Database connection error');
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'Database connection failed. Please try again later.'
      }, { status: 503 });
    }

    console.error('❌ Unhandled error during student registration');
    return NextResponse.json<ApiResponse>({
      success: false,
      error: 'Registration failed. Please try again.',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    }, { status: 500 });
  }
}