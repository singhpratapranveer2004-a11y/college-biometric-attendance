import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import Faculty from '@/models/Faculty';
import { ApiResponse } from '@/types';

export async function POST(req: NextRequest) {
  console.log('👨‍🏫 Faculty login API called');
  
  try {
    const body = await req.json();
    console.log('📝 Login request received:', { 
      hasEmployeeId: !!body.employee_id, 
      hasPassword: !!body.password,
      employeeId: body.employee_id
    });
    
    const { employee_id, password } = body;

    // Validation
    if (!employee_id || !password) {
      console.error('❌ Missing required fields:', { 
        hasEmployeeId: !!employee_id, 
        hasPassword: !!password 
      });
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'Employee ID and password are required'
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

    const upperEmployeeId = employee_id.toUpperCase();
    console.log('🔍 Searching for faculty with ID:', upperEmployeeId);

    // Find faculty by employee ID
    const faculty = await Faculty.findOne({ 
      employee_id: upperEmployeeId 
    });

    if (!faculty) {
      console.error('❌ Faculty not found:', { employeeId: upperEmployeeId });
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'Faculty ID not found. Please check your employee ID or register first.'
      }, { status: 404 });
    }

    console.log('✅ Faculty found:', { 
      id: faculty._id, 
      name: faculty.name,
      employeeId: faculty.employee_id
    });

    // Verify password
    const isPasswordValid = await faculty.comparePassword(password);
    console.log('🔑 Password validation result:', { isValid: isPasswordValid });
    
    if (!isPasswordValid) {
      console.error('❌ Invalid password for faculty:', { employeeId: upperEmployeeId });
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'Invalid password. Please check your password and try again.'
      }, { status: 401 });
    }

    const response = {
      success: true,
      message: 'Faculty login successful',
      data: {
        id: faculty._id,
        name: faculty.name,
        employee_id: faculty.employee_id,
        userType: 'faculty' as const
      }
    };

    console.log('✅ Login successful, returning response:', {
      facultyId: response.data.id,
      name: response.data.name,
      employeeId: response.data.employee_id
    });
    
    return NextResponse.json<ApiResponse>(response, { status: 200 });

  } catch (error: any) {
    console.error('❌ Faculty login error:', {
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

    console.error('❌ Unhandled error during faculty login');
    return NextResponse.json<ApiResponse>({
      success: false,
      error: 'Login failed. Please try again.',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    }, { status: 500 });
  }
}