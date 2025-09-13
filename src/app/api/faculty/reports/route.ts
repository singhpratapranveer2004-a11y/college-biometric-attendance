import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import dbConnect from '@/lib/db';
import Faculty from '@/models/Faculty';
import AttendanceLog from '@/models/AttendanceLog';
import Student from '@/models/Student';
import { ApiResponse } from '@/types';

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

    // Get date range from query params
    const url = new URL(req.url);
    const startDateParam = url.searchParams.get('startDate');
    const endDateParam = url.searchParams.get('endDate');

    const startDate = startDateParam ? new Date(startDateParam) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const endDate = endDateParam ? new Date(endDateParam) : new Date();
    
    // Set end date to end of day
    endDate.setHours(23, 59, 59, 999);

    // Fetch attendance logs for the faculty within date range
    const attendanceLogs = await AttendanceLog.find({
      faculty_id: faculty._id,
      date_time: { $gte: startDate, $lte: endDate }
    })
    .populate('student_id', 'name enroll_id')
    .sort({ date_time: -1 });

    // Calculate summary statistics
    const totalLogs = attendanceLogs.length;
    const totalPresent = attendanceLogs.filter(log => log.status === 'Present').length;
    const totalAbsent = totalLogs - totalPresent;
    const uniqueStudents = new Set(attendanceLogs.map(log => log.student_id._id.toString()));
    const uniqueSessions = new Set(attendanceLogs.map(log => log.session_id).filter(Boolean));
    
    const averageAttendance = totalLogs > 0 ? Math.round((totalPresent / totalLogs) * 100) : 0;

    // Process session data
    const sessionStats = new Map();
    attendanceLogs.forEach(log => {
      if (log.session_id) {
        if (!sessionStats.has(log.session_id)) {
          sessionStats.set(log.session_id, {
            sessionId: log.session_id,
            date: log.date_time.toISOString().split('T')[0],
            startTime: log.date_time,
            endTime: log.date_time,
            students: new Set(),
            presentStudents: 0
          });
        }
        
        const stats = sessionStats.get(log.session_id);
        stats.students.add(log.student_id._id.toString());
        if (log.status === 'Present') {
          stats.presentStudents++;
        }
        
        // Update time range
        if (log.date_time < stats.startTime) stats.startTime = log.date_time;
        if (log.date_time > stats.endTime) stats.endTime = log.date_time;
      }
    });

    const sessionData = Array.from(sessionStats.values()).map(stats => ({
      sessionId: stats.sessionId,
      date: stats.date,
      startTime: stats.startTime.toLocaleTimeString(),
      duration: `${Math.round((stats.endTime - stats.startTime) / (1000 * 60))}m`,
      studentsPresent: stats.presentStudents,
      attendanceRate: stats.students.size > 0 ? Math.round((stats.presentStudents / stats.students.size) * 100) : 0
    }));

    // Process student data
    const studentStats = new Map();
    attendanceLogs.forEach(log => {
      const studentId = log.student_id._id.toString();
      const student = log.student_id as any;
      
      if (!studentStats.has(studentId)) {
        studentStats.set(studentId, {
          studentId,
          studentName: student.name,
          enrollId: student.enroll_id,
          totalSessions: 0,
          presentCount: 0,
          absentCount: 0
        });
      }
      
      const stats = studentStats.get(studentId);
      stats.totalSessions++;
      if (log.status === 'Present') {
        stats.presentCount++;
      } else {
        stats.absentCount++;
      }
    });

    const studentData = Array.from(studentStats.values()).map(stats => ({
      ...stats,
      attendancePercentage: stats.totalSessions > 0 ? 
        Math.round((stats.presentCount / stats.totalSessions) * 100) : 0
    }));

    // Process daily statistics
    const dailyStats = new Map();
    attendanceLogs.forEach(log => {
      const date = log.date_time.toISOString().split('T')[0];
      
      if (!dailyStats.has(date)) {
        dailyStats.set(date, {
          date,
          sessions: new Set(),
          studentsPresent: 0,
          totalStudents: new Set()
        });
      }
      
      const stats = dailyStats.get(date);
      if (log.session_id) stats.sessions.add(log.session_id);
      stats.totalStudents.add(log.student_id._id.toString());
      if (log.status === 'Present') {
        stats.studentsPresent++;
      }
    });

    const dailyStatsArray = Array.from(dailyStats.values())
      .map(stats => ({
        date: stats.date,
        sessionsCount: stats.sessions.size,
        studentsPresent: stats.studentsPresent,
        attendanceRate: stats.totalStudents.size > 0 ? 
          Math.round((stats.studentsPresent / stats.totalStudents.size) * 100) : 0
      }))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    const reportData = {
      summary: {
        totalSessions: uniqueSessions.size,
        totalStudents: uniqueStudents.size,
        averageAttendance,
        totalPresent,
        totalAbsent
      },
      sessionData,
      studentData,
      dailyStats: dailyStatsArray
    };

    return NextResponse.json<ApiResponse>({
      success: true,
      data: reportData
    });

  } catch (error: any) {
    console.error('Faculty reports API error:', error);
    return NextResponse.json<ApiResponse>({
      success: false,
      error: 'Internal server error'
    }, { status: 500 });
  }
}
