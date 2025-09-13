import { NextRequest, NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import Student from '@/models/Student';
import Faculty from '@/models/Faculty';

export async function GET(req: NextRequest) {
  try {
    await dbConnect();
    
    const students = await Student.find({}, { name: 1, enroll_id: 1, _id: 1 }).limit(5);
    const faculty = await Faculty.find({}, { name: 1, employee_id: 1, _id: 1 }).limit(5);
    
    console.log('Students found:', students.length);
    console.log('Faculty found:', faculty.length);
    
    return NextResponse.json({
      success: true,
      data: {
        students: students.map(s => ({
          id: s._id,
          name: s.name,
          enroll_id: s.enroll_id
        })),
        faculty: faculty.map(f => ({
          id: f._id,
          name: f.name,
          employee_id: f.employee_id
        }))
      }
    });
  } catch (error: any) {
    console.error('Error listing users:', error);
    return NextResponse.json({
      success: false,
      error: error.message
    }, { status: 500 });
  }
}