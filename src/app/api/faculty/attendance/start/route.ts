import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import dbConnect from '@/lib/db';
import Faculty from '@/models/Faculty';
import { ApiResponse, AttendanceSession } from '@/types';
import { generateSessionId } from '@/lib/utils';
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

    const { subject } = await req.json();
    
    if (!subject || !subject.trim()) {
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'Subject is required'
      }, { status: 400 });
    }

    await dbConnect();

    // Find faculty by employee ID
    const faculty = await Faculty.findOne({ 
      employee_id: session.user.userId 
    }).select('-password');

    if (!faculty) {
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'Faculty not found'
      }, { status: 404 });
    }

    // End any existing session first (allow faculty to start new sessions)
    const existingSession = sessionManager.getSessionByFacultyId(faculty._id.toString());
    if (existingSession) {
      sessionManager.endSession(existingSession.id);
      console.log('Ended existing session for faculty:', faculty._id.toString());
    }

    // Create new attendance session
    const sessionId = generateSessionId();
    const newSession: AttendanceSession = {
      id: sessionId,
      faculty_id: faculty._id.toString(),
      faculty_name: faculty.name,
      subject: subject.trim(),
      start_time: new Date(),
      is_active: true,
      attendees: []
    };

    // Store the session using session manager
    sessionManager.addSession(newSession);

    // Update faculty's session list
    await Faculty.findByIdAndUpdate(
      faculty._id, 
      { 
        $push: { class_sessions: sessionId }
      }
    );

    return NextResponse.json<ApiResponse<AttendanceSession>>({
      success: true,
      message: 'Attendance session started successfully',
      data: newSession
    });

  } catch (error: any) {
    console.error('Start attendance session API error:', error);
    return NextResponse.json<ApiResponse>({
      success: false,
      error: 'Internal server error'
    }, { status: 500 });
  }
}

