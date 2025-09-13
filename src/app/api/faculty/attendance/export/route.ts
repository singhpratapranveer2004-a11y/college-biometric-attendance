import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import dbConnect from '@/lib/db';
import Faculty from '@/models/Faculty';
import AttendanceLog from '@/models/AttendanceLog';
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

    // Get date range from query params (default to last 30 days)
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

    // Create CSV content
    const csvHeaders = [
      'Date',
      'Time',
      'Student Name',
      'Enrollment ID',
      'Status',
      'Session ID'
    ];

    const csvRows = attendanceLogs.map(log => {
      const student = log.student_id as any;
      return [
        log.date_time.toLocaleDateString(),
        log.date_time.toLocaleTimeString(),
        student?.name || 'Unknown Student',
        student?.enroll_id || 'Unknown ID',
        log.status,
        log.session_id || 'No Session'
      ];
    });

    // Combine headers and rows
    const csvContent = [
      csvHeaders.join(','),
      ...csvRows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n');

    // Create response with CSV content
    const response = new NextResponse(csvContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': `attachment; filename="attendance_report_${startDate.toISOString().split('T')[0]}_to_${endDate.toISOString().split('T')[0]}.csv"`
      }
    });

    return response;

  } catch (error: any) {
    console.error('Export attendance API error:', error);
    return NextResponse.json<ApiResponse>({
      success: false,
      error: 'Internal server error'
    }, { status: 500 });
  }
}
