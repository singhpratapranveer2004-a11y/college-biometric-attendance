import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import Student from '@/models/Student';
import { ApiResponse } from '@/types';

export async function POST(req: NextRequest) {
  console.log('👨‍🎓 Student login API called');
  
  try {
    const body = await req.json();
    console.log('📝 Login request received:', { 
      hasEnrollId: !!body.enroll_id, 
      hasPassword: !!body.password,
      enrollId: body.enroll_id
    });
    
    const { enroll_id, password } = body;

    // Validation
    if (!enroll_id || !password) {
      console.error('❌ Missing required fields:', { 
        hasEnrollId: !!enroll_id, 
        hasPassword: !!password 
      });
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'Enrollment ID and password are required'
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

    const upperEnrollId = enroll_id.toUpperCase();
    console.log('🔍 Searching for student with ID:', upperEnrollId);

    // Find student by enrollment ID
    const student = await Student.findOne({ 
      enroll_id: upperEnrollId 
    });

    if (!student) {
      console.error('❌ Student not found:', { enrollId: upperEnrollId });
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'Student ID not found. Please check your enrollment ID or register first.'
      }, { status: 404 });
    }

    console.log('✅ Student found:', { 
      id: student._id, 
      name: student.name,
      enrollId: student.enroll_id
    });

    // Verify password
    const isPasswordValid = await student.comparePassword(password);
    console.log('🔑 Password validation result:', { isValid: isPasswordValid });
    
    if (!isPasswordValid) {
      console.error('❌ Invalid password for student:', { enrollId: upperEnrollId });
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'Invalid password. Please check your password and try again.'
      }, { status: 401 });
    }

    const response = {
      success: true,
      message: 'Student login successful',
      data: {
        id: student._id,
        name: student.name,
        enroll_id: student.enroll_id,
        face_registered: !!student.face_token,
        userType: 'student' as const
      }
    };

    console.log('✅ Login successful, returning response:', {
      studentId: response.data.id,
      name: response.data.name,
      enrollId: response.data.enroll_id,
      faceRegistered: response.data.face_registered
    });
    
    return NextResponse.json<ApiResponse>(response, { status: 200 });

  } catch (error: any) {
    console.error('❌ Student login error:', {
      message: error.message,
      code: error.code,
      name: error.name,
      stack: error.stack
    });
    
    // Handle database connection errors
    if (error.message?.includes('connection') || error.message?.includes('connect')) {
      console.error('❌ Database connection error during login');
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'Database connection failed. Please try again later.'
      }, { status: 503 });
    }

    console.error('❌ Unhandled error during student login');
    return NextResponse.json<ApiResponse>({
      success: false,
      error: 'Login failed. Please try again.',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    }, { status: 500 });
  }
}