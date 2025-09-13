import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import dbConnect from '@/lib/db';
import Student from '@/models/Student';
import TimetableEntry from '@/models/Timetable';
import { ApiResponse } from '@/types';

interface TimetableEntry {
  day: string;
  time: string;
  subject: string;
  faculty: string;
  room: string;
}

/**
 * POST: Store/Update student's timetable
 * Accepts array of timetable entries and stores them in database using the TimetableEntry model
 */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    
    // Verify authentication and user type
    if (!session?.user || session.user.userType !== 'student') {
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'Unauthorized access'
      }, { status: 401 });
    }

    const { timetable } = await request.json();

    // Validate request data
    if (!timetable || !Array.isArray(timetable) || timetable.length === 0) {
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'Invalid timetable data provided'
      }, { status: 400 });
    }

    await dbConnect();

    // Find student in database
    const student = await Student.findOne({ 
      enroll_id: session.user.userId 
    }).select('_id name enroll_id');

    if (!student) {
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'Student not found'
      }, { status: 404 });
    }

    // Validate each timetable entry
    const validEntries = [];
    const errors = [];

    for (let i = 0; i < timetable.length; i++) {
      const entry = timetable[i];
      
      // Basic validation
      if (!entry.day || !entry.time || !entry.subject) {
        errors.push(`Entry ${i + 1}: Missing required fields (day, time, subject)`);
        continue;
      }

      // Validate day format
      const validDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
      if (!validDays.includes(entry.day)) {
        errors.push(`Entry ${i + 1}: Invalid day "${entry.day}"`);
        continue;
      }

      // Create validated entry
      validEntries.push({
        student_id: student._id,
        day: entry.day,
        time: entry.time,
        subject: entry.subject.trim(),
        faculty: entry.faculty?.trim() || 'TBD',
        room: entry.room?.trim() || 'TBD'
      });
    }

    // Return errors if validation failed
    if (errors.length > 0) {
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'Validation errors found',
        data: { errors }
      }, { status: 400 });
    }

    if (validEntries.length === 0) {
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'No valid entries to store'
      }, { status: 400 });
    }

    try {
      // Delete existing timetable entries for this student
      await TimetableEntry.deleteMany({ student_id: student._id });

      // Insert new timetable entries
      const savedEntries = await TimetableEntry.insertMany(validEntries);

      return NextResponse.json<ApiResponse>({
        success: true,
        message: 'Timetable uploaded successfully',
        data: {
          entries_saved: savedEntries.length,
          entries_processed: timetable.length
        }
      });

    } catch (dbError: any) {
      // Handle duplicate entry errors
      if (dbError.code === 11000) {
        return NextResponse.json<ApiResponse>({
          success: false,
          error: 'Duplicate timetable entry detected. Please check for overlapping time slots.'
        }, { status: 400 });
      }

      throw dbError;
    }

  } catch (error: any) {
    console.error('Timetable upload error:', error);
    return NextResponse.json<ApiResponse>({
      success: false,
      error: 'Internal server error'
    }, { status: 500 });
  }
}

/**
 * GET: Retrieve student's timetable
 * Returns organized timetable data by day and time
 */
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    
    // Verify authentication and user type
    if (!session?.user || session.user.userType !== 'student') {
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'Unauthorized access'
      }, { status: 401 });
    }

    await dbConnect();

    // Find student in database
    const student = await Student.findOne({ 
      enroll_id: session.user.userId 
    }).select('_id name enroll_id');

    if (!student) {
      return NextResponse.json<ApiResponse>({
        success: false,
        error: 'Student not found'
      }, { status: 404 });
    }

    // Retrieve student's timetable entries
    const timetableEntries = await TimetableEntry.find({
      student_id: student._id
    }).sort({ day: 1, time: 1 });

    // Organize timetable by days
    const organizedTimetable = organizeTimetableByDay(timetableEntries);

    return NextResponse.json<ApiResponse>({
      success: true,
      message: 'Timetable retrieved successfully',
      data: {
        student: {
          id: student._id,
          name: student.name,
          enrollment_id: student.enroll_id
        },
        timetable: organizedTimetable,
        total_entries: timetableEntries.length
      }
    });

  } catch (error: any) {
    console.error('Timetable fetch error:', error);
    return NextResponse.json<ApiResponse>({
      success: false,
      error: 'Internal server error'
    }, { status: 500 });
  }
}

/**
 * Helper function to organize timetable entries by day
 * @param entries - Array of timetable entries from database
 * @returns Object with days as keys and sorted entries as values
 */
function organizeTimetableByDay(entries: any[]) {
  const dayOrder = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const organized: { [key: string]: any[] } = {};

  // Initialize all days
  dayOrder.forEach(day => {
    organized[day] = [];
  });

  // Group entries by day
  entries.forEach(entry => {
    if (organized[entry.day]) {
      organized[entry.day].push({
        id: entry._id,
        time: entry.time,
        subject: entry.subject,
        faculty: entry.faculty || 'TBD',
        room: entry.room || 'TBD',
        created_at: entry.created_at
      });
    }
  });

  // Sort entries within each day by time
  dayOrder.forEach(day => {
    organized[day].sort((a, b) => {
      // Basic time comparison (can be enhanced for complex time formats)
      const timeA = a.time.split('-')[0].replace(':', '');
      const timeB = b.time.split('-')[0].replace(':', '');
      return parseInt(timeA) - parseInt(timeB);
    });
  });

  return organized;
}
