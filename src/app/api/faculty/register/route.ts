import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import Faculty from '@/models/Faculty';
import { ApiResponse } from '@/types';

export async function POST(req: NextRequest) {
  console.log('👨‍🏫 Faculty registration API called');
  
  try {
    const body = await req.json();
    console.log('📝 Request body received:', { 
      hasFullName: !!body.fullName, 
      hasName: !!body.name,
      hasEmployeeId: !!body.employee_id, 
      hasPassword: !!body.password,
      employeeId: body.employee_id || body.ID
    });
    
    // Support both fullName/name and employee_id/ID for flexibility
    const fullName = body.fullName || body.name;
    const employeeId = body.employee_id || body.ID;
    const { password } = body;

    // Validation
    if (!fullName || !employeeId || !password) {
      console.error('❌ Missing required fields:', { 
        hasFullName: !!fullName, 
        hasEmployeeId: !!employeeId, 
        hasPassword: !!password 
      });
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'Full name, employee ID, and password are required'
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

    const upperEmployeeId = employeeId.toUpperCase();
    console.log('🔍 Checking for existing faculty with ID:', upperEmployeeId);

    // Check if faculty already exists
    const existingFaculty = await Faculty.findOne({ 
      employee_id: upperEmployeeId 
    });

    if (existingFaculty) {
      console.error('❌ Faculty already exists:', { 
        existingId: existingFaculty.employee_id,
        existingName: existingFaculty.name 
      });
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'Faculty ID already exists. Please use a different employee ID or sign in instead.'
      }, { status: 409 });
    }

    console.log('✅ No existing faculty found, creating new faculty...');

    // Create new faculty
    const facultyData = {
      name: fullName.trim(),
      employee_id: upperEmployeeId,
      password
    };

    console.log('📝 Creating faculty with data:', { 
      name: facultyData.name,
      employee_id: facultyData.employee_id,
      passwordLength: facultyData.password.length
    });

    const faculty = new Faculty(facultyData);
    
    console.log('💾 Saving faculty to database...');
    await faculty.save();
    console.log('✅ Faculty saved successfully with ID:', faculty._id);

    const response = {
      success: true,
      message: 'Faculty registered successfully',
      data: {
        id: faculty._id,
        fullName: faculty.name,
        name: faculty.name, // Support both for compatibility
        ID: faculty.employee_id,
        employee_id: faculty.employee_id // Support both for compatibility
      }
    };

    console.log('✅ Registration successful, returning response:', response);
    
    return NextResponse.json<ApiResponse>(response, { status: 201 });

  } catch (error: any) {
    console.error('❌ Faculty registration error:', {
      message: error.message,
      code: error.code,
      name: error.name,
      stack: error.stack
    });
    
    // Handle specific MongoDB errors
    if (error.code === 11000) {
      console.error('❌ Duplicate key error - faculty already exists');
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'Faculty ID already exists. Please use a different employee ID or sign in instead.'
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

    console.error('❌ Unhandled error during faculty registration');
    return NextResponse.json<ApiResponse>({
      success: false,
      error: 'Registration failed. Please try again.',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    }, { status: 500 });
  }
}