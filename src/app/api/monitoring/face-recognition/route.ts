import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import dbConnect from '@/lib/db';
import { performanceMonitor } from '@/lib/faceRecognitionOptimizations';
import { ErrorLogger } from '@/lib/errorHandling';
import { authRateLimiter } from '@/lib/faceRecognitionSecurity';

// Face Recognition Analytics Model
interface FaceRecognitionLog {
  userId: string;
  operation: 'enrollment' | 'authentication' | 'detection' | 'comparison';
  success: boolean;
  timestamp: number;
  duration: number;
  confidenceScore?: number;
  errorType?: string;
  deviceFingerprint?: string;
  antiSpoofingPassed?: boolean;
  livenessScore?: number;
  metadata?: Record<string, any>;
}

interface AnalyticsQuery {
  startDate?: string;
  endDate?: string;
  operation?: string;
  userId?: string;
  success?: boolean;
  limit?: number;
}

// GET /api/monitoring/face-recognition - Get analytics data
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    // Only allow faculty and admin access
    if (!session || session.user.userType !== 'faculty') {
      return NextResponse.json({
        success: false,
        error: 'Unauthorized access'
      }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const timeWindow = parseInt(searchParams.get('timeWindow') || '3600000'); // Default 1 hour
    const operation = searchParams.get('operation');
    const detailed = searchParams.get('detailed') === 'true';

    // Get performance report
    const performanceReport = performanceMonitor.getPerformanceReport(timeWindow);
    
    // Get error statistics
    const errorStats = ErrorLogger.getInstance().getStats();
    
    // Get rate limiting statistics
    const rateLimitStats = getRateLimitingStats();

    // Basic response
    const response = {
      success: true,
      data: {
        timeWindow,
        timestamp: Date.now(),
        performance: {
          overall: performanceReport.overall,
          operations: operation 
            ? { [operation]: performanceReport.operations[operation] }
            : performanceReport.operations
        },
        errors: {
          summary: {
            total: errorStats.totalErrors,
            recent: errorStats.recentErrors,
            byCategory: errorStats.byCategory,
            bySeverity: errorStats.bySeverity
          }
        },
        rateLimiting: rateLimitStats
      }
    };

    // Add detailed logs if requested
    if (detailed) {
      const errorLogs = ErrorLogger.getInstance().getLogs({
        since: Date.now() - timeWindow
      });

      response.data.errors = {
        ...response.data.errors,
        recentLogs: errorLogs.slice(-50) // Last 50 errors
      };
    }

    return NextResponse.json(response);

  } catch (error) {
    console.error('Face recognition monitoring API error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to fetch monitoring data'
    }, { status: 500 });
  }
}

// POST /api/monitoring/face-recognition - Log analytics event
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session) {
      return NextResponse.json({
        success: false,
        error: 'Unauthorized access'
      }, { status: 401 });
    }

    const logData: FaceRecognitionLog = await request.json();
    
    // Validate required fields
    if (!logData.operation || !logData.userId || typeof logData.success !== 'boolean') {
      return NextResponse.json({
        success: false,
        error: 'Missing required fields: operation, userId, success'
      }, { status: 400 });
    }

    // Log the analytics event (in a real app, store in database)
    await logFaceRecognitionEvent({
      ...logData,
      timestamp: logData.timestamp || Date.now(),
      sessionUser: session.user.userId
    });

    return NextResponse.json({
      success: true,
      message: 'Analytics event logged successfully'
    });

  } catch (error) {
    console.error('Face recognition analytics logging error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to log analytics event'
    }, { status: 500 });
  }
}

// Helper functions
function getRateLimitingStats() {
  // This would typically query a database
  // For now, return mock data structure
  return {
    activeBlocks: 0,
    totalAttempts24h: 0,
    failedAttempts24h: 0,
    averageAttemptsPerUser: 0,
    topBlockedUsers: []
  };
}

async function logFaceRecognitionEvent(logData: FaceRecognitionLog & { sessionUser: string }) {
  // In a production system, this would store to database
  // For now, we'll use the existing performance monitor
  console.log('Face Recognition Analytics Event:', {
    timestamp: new Date(logData.timestamp).toISOString(),
    operation: logData.operation,
    user: logData.userId,
    success: logData.success,
    duration: logData.duration,
    confidence: logData.confidenceScore,
    antiSpoofing: logData.antiSpoofingPassed,
    loggedBy: logData.sessionUser
  });

  // Store in performance monitor for immediate access
  // In production, also store in database for historical analysis
}