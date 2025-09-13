import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import Faculty from '@/models/Faculty';
import bcrypt from 'bcryptjs';

export async function POST(request: NextRequest) {
  try {
    const { action, employeeId, password, name } = await request.json();

    await dbConnect();

    if (action === 'register') {
      // Test faculty registration
      console.log('🧪 Testing faculty registration:', { employeeId, name });

      // Check if faculty already exists
      const existingFaculty = await Faculty.findOne({ 
        employee_id: employeeId.toUpperCase() 
      });

      if (existingFaculty) {
        return NextResponse.json({
          success: false,
          error: 'Faculty already exists',
          debug: {
            existingId: existingFaculty.employee_id,
            existingName: existingFaculty.name
          }
        });
      }

      // Create new faculty
      const faculty = new Faculty({
        name: name.trim(),
        employee_id: employeeId.toUpperCase(),
        password
      });

      await faculty.save();

      return NextResponse.json({
        success: true,
        message: 'Faculty registered successfully',
        data: {
          id: faculty._id,
          name: faculty.name,
          employee_id: faculty.employee_id,
          hasComparePassword: typeof faculty.comparePassword === 'function'
        }
      });

    } else if (action === 'login') {
      // Test faculty login
      console.log('🧪 Testing faculty login:', { employeeId });

      const faculty = await Faculty.findOne({ 
        employee_id: employeeId.toUpperCase() 
      });

      if (!faculty) {
        return NextResponse.json({
          success: false,
          error: 'Faculty not found',
          debug: {
            searchedId: employeeId.toUpperCase()
          }
        });
      }

      console.log('👨‍🏫 Faculty found:', {
        id: faculty._id,
        name: faculty.name,
        employee_id: faculty.employee_id,
        hasPassword: !!faculty.password,
        hasComparePassword: typeof faculty.comparePassword === 'function'
      });

      // Test password comparison
      let passwordValid = false;
      let comparisonError = null;

      try {
        if (typeof faculty.comparePassword === 'function') {
          passwordValid = await faculty.comparePassword(password);
        } else {
          // Fallback to direct bcrypt comparison
          passwordValid = await bcrypt.compare(password, faculty.password);
        }
      } catch (error: any) {
        comparisonError = error.message;
        console.error('Password comparison failed:', error);
      }

      return NextResponse.json({
        success: true,
        data: {
          facultyFound: true,
          facultyId: faculty._id,
          facultyName: faculty.name,
          employeeId: faculty.employee_id,
          passwordValid,
          comparisonError,
          hasComparePassword: typeof faculty.comparePassword === 'function',
          hasStoredPassword: !!faculty.password,
          passwordLength: password?.length
        }
      });

    } else if (action === 'list') {
      // List all faculty for debugging
      const faculties = await Faculty.find({}).select('name employee_id').limit(10);
      
      return NextResponse.json({
        success: true,
        data: {
          count: faculties.length,
          faculties: faculties.map(f => ({
            id: f._id,
            name: f.name,
            employee_id: f.employee_id
          }))
        }
      });
    }

    return NextResponse.json({
      success: false,
      error: 'Invalid action. Use "register", "login", or "list"'
    });

  } catch (error: any) {
    console.error('Faculty auth test error:', error);
    return NextResponse.json({
      success: false,
      error: error.message,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  return NextResponse.json({
    success: true,
    message: 'Faculty Authentication Test Endpoint',
    usage: {
      register: 'POST { "action": "register", "employeeId": "FAC001", "password": "password123", "name": "Test Faculty" }',
      login: 'POST { "action": "login", "employeeId": "FAC001", "password": "password123" }',
      list: 'POST { "action": "list" }'
    }
  });
}