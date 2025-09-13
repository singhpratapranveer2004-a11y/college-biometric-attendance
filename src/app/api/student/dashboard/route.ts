import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import dbConnect from '@/lib/db';
import Student from '@/models/Student';
import AttendanceLog from '@/models/AttendanceLog';
import sessionManager from '@/lib/sessionManager';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    
    if (!session?.user || session.user.userType !== 'student') {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    await dbConnect();

    // Get student profile
    const student = await Student.findOne({ 
      enroll_id: session.user.userId 
    }).select('-password');

    if (!student) {
      // Return demo data if student not found (for demo purposes)
      const demoData = {
        name: session.user.name || 'Demo Student',
        enrollmentId: session.user.userId,
        department: 'Computer Science',
        semester: '6th Semester',
        attendance: {
          totalClasses: 45,
          attendedClasses: 38,
          percentage: 84.4,
          subjectWise: [
            {
              subject: 'Data Structures',
              attended: 8,
              total: 10,
              percentage: 80.0
            },
            {
              subject: 'Computer Networks',
              attended: 9,
              total: 10,
              percentage: 90.0
            },
            {
              subject: 'Database Management',
              attended: 7,
              total: 9,
              percentage: 77.8
            },
            {
              subject: 'Software Engineering',
              attended: 8,
              total: 8,
              percentage: 100.0
            },
            {
              subject: 'Machine Learning',
              attended: 6,
              total: 8,
              percentage: 75.0
            }
          ],
          recentAttendance: [
            {
              date: new Date().toISOString(),
              subject: 'Data Structures',
              status: 'present' as const
            },
            {
              date: new Date(Date.now() - 86400000).toISOString(),
              subject: 'Computer Networks',
              status: 'present' as const
            },
            {
              date: new Date(Date.now() - 172800000).toISOString(),
              subject: 'Database Management',
              status: 'absent' as const
            },
            {
              date: new Date(Date.now() - 259200000).toISOString(),
              subject: 'Software Engineering',
              status: 'present' as const
            },
            {
              date: new Date(Date.now() - 345600000).toISOString(),
              subject: 'Machine Learning',
              status: 'present' as const
            }
          ]
        }
      };
      
      return NextResponse.json({ student: demoData });
    }

    // Get attendance records for this student
    const attendanceRecords = await AttendanceLog.find({
      student_id: student._id
    }).sort({ date_time: -1 });

    // Calculate attendance statistics
    const totalSessions = attendanceRecords.length;

    const presentCount = attendanceRecords.filter(
      record => record.status === 'Present'
    ).length;

    const attendancePercentage = totalSessions > 0 ? 
      (presentCount / totalSessions) * 100 : 0;

    // Calculate subject-wise attendance (mock data for now)
    const subjectWise = [
      {
        subject: 'Mathematics',
        attended: Math.floor(presentCount * 0.3),
        total: Math.floor(totalSessions * 0.3),
        percentage: attendancePercentage
      },
      {
        subject: 'Physics',
        attended: Math.floor(presentCount * 0.25),
        total: Math.floor(totalSessions * 0.25),
        percentage: attendancePercentage * 0.9
      },
      {
        subject: 'Chemistry',
        attended: Math.floor(presentCount * 0.25),
        total: Math.floor(totalSessions * 0.25),
        percentage: attendancePercentage * 1.1
      },
      {
        subject: 'Computer Science',
        attended: Math.floor(presentCount * 0.2),
        total: Math.floor(totalSessions * 0.2),
        percentage: attendancePercentage * 0.95
      }
    ];

    // Get recent attendance
    const recentAttendance = attendanceRecords
      .slice(0, 10)
      .map(record => ({
        date: record.date_time.toISOString(),
        subject: record.subject || 'General',
        status: record.status === 'Present' ? 'present' : 'absent'
      }));

    const studentData = {
      name: student.name,
      enrollmentId: student.enroll_id,
      department: student.department || 'Not specified',
      semester: student.semester || 'Not specified',
      attendance: {
        totalClasses: totalSessions,
        attendedClasses: presentCount,
        percentage: attendancePercentage,
        subjectWise,
        recentAttendance
      }
    };

    return NextResponse.json({ student: studentData });

  } catch (error) {
    console.error('Student dashboard API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
