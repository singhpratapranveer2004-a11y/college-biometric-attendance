import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import dbConnect from '@/lib/db';
import Student from '@/models/Student';
import AttendanceLog from '@/models/AttendanceLog';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || session.user.userType !== 'student') {
      return NextResponse.json({
        success: false,
        error: 'Unauthorized access'
      }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get('sessionId');

    if (!sessionId) {
      return NextResponse.json({
        success: false,
        error: 'Session ID is required'
      }, { status: 400 });
    }

    await dbConnect();

    // Find the student
    const student = await Student.findOne({ 
      enroll_id: session.user.userId 
    }).select('_id');

    if (!student) {
      return NextResponse.json({
        success: false,
        error: 'Student not found'
      }, { status: 404 });
    }

    // Check for existing attendance record
    const attendanceRecord = await AttendanceLog.findOne({
      student_id: student._id,
      session_id: sessionId
    }).populate('faculty_id', 'name');

    if (attendanceRecord) {
      return NextResponse.json({
        success: true,
        attendanceRecord: {
          sessionId: attendanceRecord.session_id,
          studentId: attendanceRecord.student_id,
          studentName: session.user.name,
          markedAt: attendanceRecord.date_time,
          marked_by_face_recognition: attendanceRecord.marked_by_face_recognition,
          confidence_score: attendanceRecord.confidence_score,
          subject: attendanceRecord.subject,
          status: attendanceRecord.status
        }
      });
    }

    return NextResponse.json({
      success: true,
      attendanceRecord: null
    });

  } catch (error) {
    console.error('Check attendance API error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to check attendance status'
    }, { status: 500 });
  }
}