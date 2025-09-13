import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import sessionManager from '@/lib/sessionManager';

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || session.user.userType !== 'student') {
      return NextResponse.json({
        success: false,
        error: 'Unauthorized access'
      }, { status: 401 });
    }

    // Get all active sessions
    const activeSessions = sessionManager.getAllActiveSessions();
    
    // Format sessions for student view
    const formattedSessions = activeSessions.map(session => ({
      id: session.id,
      faculty_name: session.faculty_name,
      subject: session.subject,
      start_time: session.start_time,
      attendee_count: session.attendees.length,
      room: session.room || null,
      duration_minutes: 60 // Default session duration
    }));

    return NextResponse.json({
      success: true,
      sessions: formattedSessions
    });

  } catch (error) {
    console.error('Active sessions API error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to fetch active sessions'
    }, { status: 500 });
  }
}