import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { ErrorLogger, ErrorCategory, ErrorSeverity } from '@/lib/errorHandling';

// GET /api/monitoring/errors - Get error logs and statistics
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    // Only allow faculty access for now
    if (!session || session.user.userType !== 'faculty') {
      return NextResponse.json({
        success: false,
        error: 'Unauthorized access'
      }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const timeWindow = parseInt(searchParams.get('timeWindow') || '3600000'); // Default 1 hour
    const category = searchParams.get('category') as ErrorCategory;
    const severity = searchParams.get('severity') as ErrorSeverity;
    const userId = searchParams.get('userId');
    const includeDetails = searchParams.get('details') === 'true';

    const errorLogger = ErrorLogger.getInstance();
    
    // Get error statistics
    const stats = errorLogger.getStats();
    
    // Get filtered logs
    const logs = errorLogger.getLogs({
      category,
      severity,
      userId,
      since: Date.now() - timeWindow
    });

    const response = {
      success: true,
      data: {
        timeWindow,
        timestamp: Date.now(),
        statistics: stats,
        summary: {
          totalErrors: logs.length,
          categoriesAffected: [...new Set(logs.map(log => log.category))].length,
          usersAffected: [...new Set(logs.map(log => log.userId).filter(Boolean))].length,
          severityDistribution: logs.reduce((acc, log) => {
            acc[log.severity] = (acc[log.severity] || 0) + 1;
            return acc;
          }, {} as Record<string, number>)
        }
      }
    };

    // Include detailed logs if requested
    if (includeDetails) {
      response.data = {
        ...response.data,
        logs: logs.slice(-100).map(log => ({
          id: log.id,
          timestamp: new Date(log.timestamp).toISOString(),
          category: log.category,
          severity: log.severity,
          userMessage: log.userMessage,
          technicalMessage: log.technicalMessage,
          userId: log.userId,
          retryable: log.retryable,
          metadata: log.metadata
        }))
      };
    }

    return NextResponse.json(response);

  } catch (error) {
    console.error('Error monitoring API error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to fetch error monitoring data'
    }, { status: 500 });
  }
}

// POST /api/monitoring/errors - Log an error (for external reporting)
export async function POST(request: NextRequest) {
  try {
    const errorData = await request.json();
    
    // Validate required fields
    if (!errorData.category || !errorData.severity || !errorData.userMessage) {
      return NextResponse.json({
        success: false,
        error: 'Missing required fields: category, severity, userMessage'
      }, { status: 400 });
    }

    // Log the error using our error handling system
    const errorLogger = ErrorLogger.getInstance();
    const errorId = errorLogger.log({
      category: errorData.category,
      severity: errorData.severity,
      userMessage: errorData.userMessage,
      technicalMessage: errorData.technicalMessage,
      metadata: {
        ...errorData.metadata,
        source: 'external_api',
        timestamp: Date.now()
      },
      userId: errorData.userId,
      sessionId: errorData.sessionId,
      retryable: errorData.retryable
    });

    return NextResponse.json({
      success: true,
      errorId,
      message: 'Error logged successfully'
    });

  } catch (error) {
    console.error('Error logging API error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to log error'
    }, { status: 500 });
  }
}