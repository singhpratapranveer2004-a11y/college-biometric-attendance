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

    const { sessionId, subject, attendanceRecords } = await req.json();

    if (!sessionId) {
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'Session ID is required'
      }, { status: 400 });
    }

    await dbConnect();

    // Get the active session
    const activeSession = sessionManager.getSession(sessionId);
    if (!activeSession) {
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'Session not found'
      }, { status: 404 });
    }

    // Verify that the session belongs to the current faculty
    if (activeSession.faculty_id !== session.user.id && 
        !activeSession.faculty_name.includes(session.user.name || '')) {
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'You can only end your own sessions'
      }, { status: 403 });
    }

    // Mark absent students for the subject/class
    let absentCount = 0;
    
    if (subject) {
      try {
        // Get all students who should be in this class/subject
        // For demo purposes, we'll get all students and mark those not present as absent
        const allStudents = await Student.find({}).select('_id enroll_id name');
        
        // Get enrollment IDs of students who were present
        const presentStudentIds = new Set(
          (attendanceRecords || []).map((record: any) => record.enrollmentId)
        );
        
        // Find students who were not present
        const absentStudents = allStudents.filter(
          student => !presentStudentIds.has(student.enroll_id)
        );
        
        // Create attendance logs for absent students
        const absentLogs = absentStudents.map(student => ({
          student_id: student._id,
          faculty_id: activeSession.faculty_id,
          subject: subject,
          session_id: sessionId,
          status: 'Absent',
          marked_by_face_recognition: false,
          date_time: new Date()
        }));
        
        if (absentLogs.length > 0) {
          await AttendanceLog.insertMany(absentLogs);
          absentCount = absentLogs.length;
          
          // Update students' attendance history
          const logIds = await AttendanceLog.find({
            session_id: sessionId,
            status: 'Absent'
          }).select('_id student_id');
          
          for (const log of logIds) {
            await Student.findByIdAndUpdate(
              log.student_id,
              { $push: { attendance_history: log._id } }
            );
          }
        }
      } catch (error) {
        console.error('Error marking absent students:', error);
      }
    }

    // End the session using session manager
    const ended = sessionManager.endSession(sessionId);
    if (!ended) {
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'Failed to end session'
      }, { status: 500 });
    }

    const stats = sessionManager.getSessionStats(sessionId);
    
    return NextResponse.json<ApiResponse>({
      success: true,
      message: 'Attendance session ended successfully',
      data: {
        sessionId,
        attendeeCount: stats?.attendeeCount || 0,
        duration: stats?.duration || 0,
        absentCount: absentCount,
        subject: subject || 'Unknown'
      }
    });

  } catch (error: any) {
    console.error('End attendance session API error:', error);
    return NextResponse.json<ApiResponse>({
      success: false,
      error: 'Internal server error'
    }, { status: 500 });
  }
}

