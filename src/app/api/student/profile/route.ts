import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import dbConnect from '@/lib/db';
import Student from '@/models/Student';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || session.user.userType !== 'student') {
      return NextResponse.json({
        success: false,
        error: 'Unauthorized access'
      }, { status: 401 });
    }

    await dbConnect();

    // Find the student with face token
    const student = await Student.findOne({ 
      enroll_id: session.user.userId 
    }).select('name enroll_id face_token createdAt');

    if (!student) {
      return NextResponse.json({
        success: false,
        error: 'Student not found'
      }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      student: {
        name: student.name,
        enroll_id: student.enroll_id,
        face_token: student.face_token || null,
        face_registered: !!student.face_token,
        joined_date: student.createdAt
      }
    });

  } catch (error) {
    console.error('Student profile API error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to fetch student profile'
    }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || session.user.userType !== 'student') {
      return NextResponse.json({
        success: false,
        error: 'Unauthorized access'
      }, { status: 401 });
    }

    const { face_token } = await request.json();

    if (!face_token) {
      return NextResponse.json({
        success: false,
        error: 'Face token is required'
      }, { status: 400 });
    }

    await dbConnect();

    // Update student's face token
    const student = await Student.findOneAndUpdate(
      { enroll_id: session.user.userId },
      { face_token: face_token },
      { new: true }
    ).select('name enroll_id face_token');

    if (!student) {
      return NextResponse.json({
        success: false,
        error: 'Student not found'
      }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      message: 'Face token updated successfully',
      student: {
        name: student.name,
        enroll_id: student.enroll_id,
        face_registered: true
      }
    });

  } catch (error) {
    console.error('Update face token API error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to update face token'
    }, { status: 500 });
  }
}