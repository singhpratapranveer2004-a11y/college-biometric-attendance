import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import dbConnect from '@/lib/db';
import Student from '@/models/Student';
import AttendanceLog from '@/models/AttendanceLog';
import sessionManager from '@/lib/sessionManager';
import { facePPService } from '@/lib/facepp';
import { performanceMonitor } from '@/lib/faceRecognitionOptimizations';
import { ErrorLogger, ErrorFactory } from '@/lib/errorHandling';

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || session.user.userType !== 'student') {
      return NextResponse.json({
        success: false,
        error: 'Unauthorized access'
      }, { status: 401 });
    }

    const { sessionId, faceImage } = await request.json();

    if (!sessionId) {
      return NextResponse.json({
        success: false,
        error: 'Session ID is required'
      }, { status: 400 });
    }

    if (!faceImage) {
      return NextResponse.json({
        success: false,
        error: 'Face image is required for biometric attendance'
      }, { status: 400 });
    }

    await dbConnect();

    // Find the student
    const student = await Student.findOne({ 
      enroll_id: session.user.userId 
    });

    if (!student) {
      return NextResponse.json({
        success: false,
        error: 'Student not found'
      }, { status: 404 });
    }

    // Check if student has registered face
    if (!student.face_token) {
      return NextResponse.json({
        success: false,
        error: 'Face not registered. Please complete face registration first.',
        requiresFaceRegistration: true
      }, { status: 400 });
    }

    // Get attendance session from session manager
    const attendanceSession = sessionManager.getSession(sessionId);
    
    if (!attendanceSession) {
      return NextResponse.json({
        success: false,
        error: 'Attendance session not found or has ended'
      }, { status: 404 });
    }

    if (!attendanceSession.is_active) {
      return NextResponse.json({
        success: false,
        error: 'Attendance session is not active'
      }, { status: 400 });
    }

    // Check if student already marked attendance for this session
    const existingAttendance = await AttendanceLog.findOne({
      student_id: student._id,
      session_id: sessionId
    });

    if (existingAttendance) {
      return NextResponse.json({
        success: false,
        error: 'Attendance already marked for this session',
        attendanceRecord: {
          markedAt: existingAttendance.date_time,
          confidence: existingAttendance.confidence_score
        }
      }, { status: 409 });
    }

    // Check if student is already marked in session manager
    if (sessionManager.isStudentMarked(sessionId, student.enroll_id)) {
      return NextResponse.json({
        success: false,
        error: 'Attendance already marked for this session'
      }, { status: 409 });
    }

    // Convert base64 image to File object for face recognition
    const base64Data = faceImage.replace(/^data:image\/[a-z]+;base64,/, '');
    const buffer = Buffer.from(base64Data, 'base64');
    const blob = new Blob([buffer], { type: 'image/jpeg' });
    const imageFile = new File([blob], 'attendance-face.jpg', { type: 'image/jpeg' });

    // Perform face authentication with performance monitoring
    const authResult = await performanceMonitor.measureOperation(
      'attendance_authentication',
      async () => {
        return await facePPService.authenticateFace(
          imageFile, 
          student.face_token, 
          student.enroll_id
        );
      },
      {
        userId: student.enroll_id,
        sessionId,
        imageSize: imageFile.size
      }
    );

    // Extract confidence and other details
    const confidence = authResult.details?.confidence || authResult.details?.adjustedScore || 0;
    const originalConfidence = authResult.details?.originalConfidence || confidence;
    const antiSpoofingPassed = authResult.details?.antiSpoofing?.passed !== false;

    // Create attendance record
    const attendanceRecord = new AttendanceLog({
      student_id: student._id,
      faculty_id: attendanceSession.faculty_id,
      session_id: sessionId,
      subject: attendanceSession.subject,
      date_time: new Date(),
      status: 'present',
      marked_by_face_recognition: true,
      confidence_score: confidence,
      face_recognition_details: {
        originalConfidence,
        adjustedScore: confidence,
        antiSpoofingPassed,
        livenessScore: authResult.details?.antiSpoofing?.livenessScore || null,
        deviceFingerprint: authResult.details?.security?.deviceFingerprint || null,
        isKnownDevice: authResult.details?.security?.isKnownDevice || false
      },
      metadata: {
        userAgent: request.headers.get('user-agent') || '',
        ipAddress: request.headers.get('x-forwarded-for') || 
                  request.headers.get('x-real-ip') || 
                  'unknown',
        timestamp: new Date(),
        sessionDuration: Date.now() - attendanceSession.start_time.getTime()
      }
    });

    await attendanceRecord.save();

    // Add to session manager
    sessionManager.addAttendee(sessionId, {
      student_id: student.enroll_id,
      student_name: student.name,
      marked_at: new Date()
    });

    // Log successful attendance
    ErrorLogger.getInstance().log({
      category: 'attendance' as any,
      severity: 'low' as any,
      userMessage: 'Attendance marked successfully via face recognition',
      metadata: {
        studentId: student.enroll_id,
        sessionId,
        confidence,
        antiSpoofingPassed,
        subject: attendanceSession.subject
      }
    });

    return NextResponse.json({
      success: true,
      message: 'Attendance marked successfully',
      attendanceRecord: {
        id: attendanceRecord._id,
        sessionId,
        studentId: student.enroll_id,
        studentName: student.name,
        markedAt: attendanceRecord.date_time,
        confidence: confidence,
        subject: attendanceSession.subject,
        faculty: attendanceSession.faculty_name,
        status: 'present',
        biometricVerified: true,
        antiSpoofingPassed,
        metadata: {
          responseTime: authResult.timestamp ? Date.now() - authResult.timestamp : null,
          deviceKnown: authResult.details?.security?.isKnownDevice
        }
      }
    });

  } catch (error: any) {
    console.error('Attendance marking error:', error);

    // Enhanced error handling
    let userMessage = 'Failed to mark attendance. Please try again.';
    let errorCode = 'ATTENDANCE_ERROR';
    
    if (error.message?.includes('rate limit') || error.message?.includes('too many')) {
      userMessage = error.message;
      errorCode = 'RATE_LIMITED';
    } else if (error.message?.includes('confidence') || error.message?.includes('not recognized')) {
      userMessage = 'Face not recognized. Please ensure good lighting and try again.';
      errorCode = 'FACE_NOT_RECOGNIZED';
    } else if (error.message?.includes('spoofing') || error.message?.includes('liveness')) {
      userMessage = 'Please use your live face. Ensure you\'re looking directly at the camera.';
      errorCode = 'ANTI_SPOOFING_FAILED';
    } else if (error.message?.includes('network') || error.message?.includes('timeout')) {
      userMessage = 'Network error. Please check your connection and try again.';
      errorCode = 'NETWORK_ERROR';
    }

    // Log error
    ErrorLogger.getInstance().log({
      category: 'attendance' as any,
      severity: 'high' as any,
      userMessage,
      technicalMessage: error.message,
      metadata: {
        errorCode,
        userId: (await getServerSession(authOptions))?.user?.userId,
        stack: error.stack
      }
    });

    return NextResponse.json({
      success: false,
      error: userMessage,
      errorCode,
      details: process.env.NODE_ENV === 'development' ? {
        originalError: error.message,
        stack: error.stack
      } : undefined
    }, { status: 500 });
  }
}

// GET method to check if attendance can be marked
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session || session.user.userType !== 'student') {
      return NextResponse.json({
        success: false,
        error: 'Unauthorized access'
      }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get('sessionId');

    if (!sessionId) {
      return NextResponse.json({
        success: false,
        error: 'Session ID is required'
      }, { status: 400 });
    }

    await dbConnect();

    // Find the student
    const student = await Student.findOne({ 
      enroll_id: session.user.userId 
    });

    if (!student) {
      return NextResponse.json({
        success: false,
        error: 'Student not found'
      }, { status: 404 });
    }

    // Get attendance session
    const attendanceSession = sessionManager.getSession(sessionId);
    
    if (!attendanceSession) {
      return NextResponse.json({
        success: false,
        error: 'Attendance session not found',
        canMarkAttendance: false
      });
    }

    // Check various conditions
    const canMarkAttendance = {
      sessionActive: attendanceSession.is_active,
      hasFaceRegistration: !!student.face_token,
      alreadyMarked: sessionManager.isStudentMarked(sessionId, student.enroll_id),
      sessionInfo: {
        id: attendanceSession.id,
        subject: attendanceSession.subject,
        facultyName: attendanceSession.faculty_name,
        startTime: attendanceSession.start_time,
        attendeeCount: attendanceSession.attendees.length
      }
    };

    const canMark = canMarkAttendance.sessionActive && 
                   canMarkAttendance.hasFaceRegistration && 
                   !canMarkAttendance.alreadyMarked;

    return NextResponse.json({
      success: true,
      canMarkAttendance: canMark,
      conditions: canMarkAttendance,
      requirements: {
        faceRegistrationRequired: !canMarkAttendance.hasFaceRegistration,
        sessionEnded: !canMarkAttendance.sessionActive,
        alreadyCompleted: canMarkAttendance.alreadyMarked
      }
    });

  } catch (error: any) {
    console.error('Attendance check error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to check attendance status',
      canMarkAttendance: false
    }, { status: 500 });
  }
}