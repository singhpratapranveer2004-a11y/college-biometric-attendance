import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import dbConnect from '@/lib/db';
import Student from '@/models/Student';
import AttendanceLog from '@/models/AttendanceLog';
import { ApiResponse } from '@/types';
import sessionManager from '@/lib/sessionManager';

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || session.user.userType !== 'faculty') {
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'Unauthorized access'
      }, { status: 401 });
    }

    const { 
      sessionId, 
      studentEnrollmentId, 
      subject, 
      confidenceScore, 
      markedByFaceRecognition 
    } = await req.json();

    if (!sessionId || !studentEnrollmentId || !subject) {
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'Session ID, student enrollment ID, and subject are required'
      }, { status: 400 });
    }

    await dbConnect();

    // Verify session exists and is active
    const activeSession = sessionManager.getSession(sessionId);
    if (!activeSession || !activeSession.is_active) {
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'Session not found or inactive'
      }, { status: 404 });
    }

    // Find student by enrollment ID
    const student = await Student.findOne({ 
      enroll_id: studentEnrollmentId.toUpperCase() 
    }).select('-password');

    if (!student) {
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'Student not found'
      }, { status: 404 });
    }

    // Check if student already marked attendance for this session
    const existingLog = await AttendanceLog.findOne({
      student_id: student._id,
      session_id: sessionId
    });

    if (existingLog) {
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'Student already marked attendance for this session'
      }, { status: 400 });
    }

    // Create attendance log with enhanced fields
    const attendanceLog = new AttendanceLog({
      student_id: student._id,
      faculty_id: activeSession.faculty_id,
      subject: subject,
      session_id: sessionId,
      status: 'Present',
      marked_by_face_recognition: markedByFaceRecognition || false,
      confidence_score: confidenceScore || null,
      date_time: new Date()
    });

    await attendanceLog.save();

    // Update student's attendance history
    await Student.findByIdAndUpdate(
      student._id,
      { 
        $push: { attendance_history: attendanceLog._id }
      }
    );

    // Add to session manager
    sessionManager.addAttendee(sessionId, {
      student_id: student._id.toString(),
      student_name: student.name,
      marked_at: new Date()
    });

    return NextResponse.json<ApiResponse>({
      success: true,
      message: 'Attendance marked successfully',
      data: {
        studentId: student._id.toString(),
        studentName: student.name,
        enrollmentId: student.enroll_id,
        timestamp: attendanceLog.date_time
      }
    });

  } catch (error: any) {
    console.error('Mark attendance API error:', error);
    return NextResponse.json<ApiResponse>({
      success: false,
      error: 'Internal server error'
    }, { status: 500 });
  }
}

