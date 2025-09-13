import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import dbConnect from '@/lib/db';
import Faculty from '@/models/Faculty';
import AttendanceLog from '@/models/AttendanceLog';
import { ApiResponse, FacultyDashboardData } from '@/types';
import sessionManager from '@/lib/sessionManager';

export async function GET(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || session.user.userType !== 'faculty') {
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'Unauthorized access'
      }, { status: 401 });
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

    // Get current date range (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    // Fetch attendance logs conducted by this faculty
    const attendanceLogs = await AttendanceLog.find({
      faculty_id: faculty._id,
      date_time: { $gte: thirtyDaysAgo }
    })
    .populate('student_id', 'name enroll_id')
    .sort({ date_time: -1 });

    // Get unique session count (group by session_id)
    const sessionIds = [...new Set(attendanceLogs.map(log => log.session_id).filter(Boolean))];
    const totalSessions = sessionIds.length;

    // Check for active session
    const activeSession = sessionManager.getSessionByFacultyId(faculty._id.toString());

    // Calculate recent sessions
    const sessionStats = new Map<string, { date: Date, students: Set<string>, startTime: Date, endTime?: Date }>();
    
    attendanceLogs.forEach(log => {
      if (log.session_id) {
        if (!sessionStats.has(log.session_id)) {
          sessionStats.set(log.session_id, {
            date: log.date_time,
            students: new Set(),
            startTime: log.date_time,
            endTime: undefined
          });
        }
        const stats = sessionStats.get(log.session_id)!;
        stats.students.add(log.student_id.toString());
        
        // Update start/end times
        if (log.date_time < stats.startTime) stats.startTime = log.date_time;
        if (!stats.endTime || log.date_time > stats.endTime) stats.endTime = log.date_time;
      }
    });

    const recentSessions = Array.from(sessionStats.entries())
      .slice(0, 5)
      .map(([sessionId, stats]) => {
        const duration = stats.endTime 
          ? `${Math.round((stats.endTime.getTime() - stats.startTime.getTime()) / (1000 * 60))}m`
          : 'Ongoing';
        
        return {
          date: stats.date.toISOString(),
          student_count: stats.students.size,
          duration
        };
      });

    const dashboardData: FacultyDashboardData = {
      profile: {
        name: faculty.name,
        employee_id: faculty.employee_id
      },
      session_summary: {
        total_sessions: totalSessions,
        active_session: activeSession || null
      },
      recent_sessions: recentSessions
    };

    return NextResponse.json<ApiResponse<FacultyDashboardData>>({
      success: true,
      data: dashboardData
    });

  } catch (error: any) {
    console.error('Faculty dashboard API error:', error);
    return NextResponse.json<ApiResponse>({
      success: false,
      error: 'Internal server error'
    }, { status: 500 });
  }
}

