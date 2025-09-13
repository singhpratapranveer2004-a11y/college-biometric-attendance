/**
 * Production-ready error handling system for face recognition
 * Provides comprehensive error categorization, logging, and user-friendly messages
 */

export enum ErrorCategory {
  NETWORK = 'network',
  API = 'api',
  VALIDATION = 'validation',
  CAMERA = 'camera',
  PROCESSING = 'processing',
  AUTHENTICATION = 'authentication',
  PERMISSION = 'permission',
  CONFIGURATION = 'configuration'
}

export enum ErrorSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical'
}

export interface ErrorContext {
  category: ErrorCategory;
  severity: ErrorSeverity;
  originalError?: Error;
  metadata?: Record<string, any>;
  timestamp?: number;
  userId?: string;
  sessionId?: string;
  retryable?: boolean;
  userMessage: string;
  technicalMessage?: string;
}

export class FaceRecognitionError extends Error {
  public readonly category: ErrorCategory;
  public readonly severity: ErrorSeverity;
  public readonly originalError?: Error;
  public readonly metadata: Record<string, any>;
  public readonly timestamp: number;
  public readonly userId?: string;
  public readonly sessionId?: string;
  public readonly retryable: boolean;
  public readonly userMessage: string;
  public readonly technicalMessage?: string;

  constructor(context: ErrorContext) {
    super(context.userMessage);
    this.name = 'FaceRecognitionError';
    this.category = context.category;
    this.severity = context.severity;
    this.originalError = context.originalError;
    this.metadata = context.metadata || {};
    this.timestamp = context.timestamp || Date.now();
    this.userId = context.userId;
    this.sessionId = context.sessionId;
    this.retryable = context.retryable || false;
    this.userMessage = context.userMessage;
    this.technicalMessage = context.technicalMessage;

    // Ensure stack trace points to original error if available
    if (context.originalError && context.originalError.stack) {
      this.stack = context.originalError.stack;
    }
  }
}

export class ErrorLogger {
  private static instance: ErrorLogger;
  private logs: Array<ErrorContext & { id: string }> = [];
  private maxLogs = 1000;

  static getInstance(): ErrorLogger {
    if (!ErrorLogger.instance) {
      ErrorLogger.instance = new ErrorLogger();
    }
    return ErrorLogger.instance;
  }

  log(error: FaceRecognitionError | ErrorContext): string {
    const id = this.generateId();
    const logEntry = error instanceof FaceRecognitionError 
      ? this.createLogFromError(error, id)
      : { ...error, id, timestamp: error.timestamp || Date.now() };

    this.logs.push(logEntry);
    
    // Maintain log size limit
    if (this.logs.length > this.maxLogs) {
      this.logs = this.logs.slice(-this.maxLogs);
    }

    // Console logging based on severity
    this.consoleLog(logEntry);

    // In production, send to monitoring service
    this.sendToMonitoringService(logEntry);

    return id;
  }

  private createLogFromError(error: FaceRecognitionError, id: string): ErrorContext & { id: string } {
    return {
      id,
      category: error.category,
      severity: error.severity,
      originalError: error.originalError,
      metadata: error.metadata,
      timestamp: error.timestamp,
      userId: error.userId,
      sessionId: error.sessionId,
      retryable: error.retryable,
      userMessage: error.userMessage,
      technicalMessage: error.technicalMessage
    };
  }

  private consoleLog(logEntry: ErrorContext & { id: string }): void {
    const prefix = `[FaceRecognition:${logEntry.id}]`;
    const context = {
      category: logEntry.category,
      severity: logEntry.severity,
      retryable: logEntry.retryable,
      metadata: logEntry.metadata
    };

    switch (logEntry.severity) {
      case ErrorSeverity.CRITICAL:
        console.error(`${prefix} CRITICAL:`, logEntry.userMessage, context, logEntry.originalError);
        break;
      case ErrorSeverity.HIGH:
        console.error(`${prefix} HIGH:`, logEntry.userMessage, context);
        break;
      case ErrorSeverity.MEDIUM:
        console.warn(`${prefix} MEDIUM:`, logEntry.userMessage, context);
        break;
      case ErrorSeverity.LOW:
        console.info(`${prefix} LOW:`, logEntry.userMessage, context);
        break;
    }
  }

  private sendToMonitoringService(logEntry: ErrorContext & { id: string }): void {
    // In production, send to your monitoring service (e.g., Sentry, DataDog, etc.)
    if (typeof window !== 'undefined' && window.location.hostname !== 'localhost') {
      // Example: Send to monitoring API
      fetch('/api/monitoring/errors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(logEntry)
      }).catch(() => {
        // Silently fail to avoid recursive errors
      });
    }
  }

  private generateId(): string {
    return Math.random().toString(36).substr(2, 9) + Date.now().toString(36);
  }

  getLogs(filters?: {
    category?: ErrorCategory;
    severity?: ErrorSeverity;
    userId?: string;
    since?: number;
  }): Array<ErrorContext & { id: string }> {
    if (!filters) return [...this.logs];

    return this.logs.filter(log => {
      if (filters.category && log.category !== filters.category) return false;
      if (filters.severity && log.severity !== filters.severity) return false;
      if (filters.userId && log.userId !== filters.userId) return false;
      if (filters.since && log.timestamp < filters.since) return false;
      return true;
    });
  }

  getStats(): {
    totalErrors: number;
    byCategory: Record<string, number>;
    bySeverity: Record<string, number>;
    recentErrors: number; // Last hour
  } {
    const oneHourAgo = Date.now() - 60 * 60 * 1000;
    
    const stats = {
      totalErrors: this.logs.length,
      byCategory: {} as Record<string, number>,
      bySeverity: {} as Record<string, number>,
      recentErrors: 0
    };

    this.logs.forEach(log => {
      // Count by category
      stats.byCategory[log.category] = (stats.byCategory[log.category] || 0) + 1;
      
      // Count by severity
      stats.bySeverity[log.severity] = (stats.bySeverity[log.severity] || 0) + 1;
      
      // Count recent errors
      if (log.timestamp > oneHourAgo) {
        stats.recentErrors++;
      }
    });

    return stats;
  }
}

// Error factory functions for common scenarios
export const ErrorFactory = {
  cameraError: (originalError: Error, metadata?: Record<string, any>): FaceRecognitionError => {
    const errorName = originalError.name;
    let userMessage = 'Camera access failed. Please check your camera and try again.';
    let retryable = true;

    switch (errorName) {
      case 'NotAllowedError':
        userMessage = 'Camera permission denied. Please allow camera access and refresh the page.';
        retryable = false;
        break;
      case 'NotFoundError':
        userMessage = 'No camera found on this device. Please connect a camera and try again.';
        retryable = false;
        break;
      case 'NotReadableError':
        userMessage = 'Camera is already in use by another application. Please close other camera apps and try again.';
        retryable = true;
        break;
      case 'OverconstrainedError':
        userMessage = 'Camera settings are not supported by your device. Using default settings.';
        retryable = true;
        break;
    }

    return new FaceRecognitionError({
      category: ErrorCategory.CAMERA,
      severity: ErrorSeverity.HIGH,
      originalError,
      metadata: { errorName, ...metadata },
      retryable,
      userMessage,
      technicalMessage: `Camera error: ${originalError.message}`
    });
  },

  apiError: (originalError: Error, endpoint: string, metadata?: Record<string, any>): FaceRecognitionError => {
    return new FaceRecognitionError({
      category: ErrorCategory.API,
      severity: ErrorSeverity.HIGH,
      originalError,
      metadata: { endpoint, ...metadata },
      retryable: true,
      userMessage: 'Face recognition service is temporarily unavailable. Please try again in a moment.',
      technicalMessage: `API error at ${endpoint}: ${originalError.message}`
    });
  },

  networkError: (originalError: Error, metadata?: Record<string, any>): FaceRecognitionError => {
    return new FaceRecognitionError({
      category: ErrorCategory.NETWORK,
      severity: ErrorSeverity.MEDIUM,
      originalError,
      metadata,
      retryable: true,
      userMessage: 'Network connection issue. Please check your internet connection and try again.',
      technicalMessage: `Network error: ${originalError.message}`
    });
  },

  validationError: (message: string, field?: string, metadata?: Record<string, any>): FaceRecognitionError => {
    return new FaceRecognitionError({
      category: ErrorCategory.VALIDATION,
      severity: ErrorSeverity.MEDIUM,
      metadata: { field, ...metadata },
      retryable: false,
      userMessage: message,
      technicalMessage: `Validation failed${field ? ` for field: ${field}` : ''}`
    });
  },

  authenticationError: (message: string, confidence?: number, metadata?: Record<string, any>): FaceRecognitionError => {
    return new FaceRecognitionError({
      category: ErrorCategory.AUTHENTICATION,
      severity: ErrorSeverity.HIGH,
      metadata: { confidence, ...metadata },
      retryable: true,
      userMessage: message,
      technicalMessage: `Authentication failed${confidence ? ` (confidence: ${confidence})` : ''}`
    });
  },

  processingError: (originalError: Error, operation: string, metadata?: Record<string, any>): FaceRecognitionError => {
    return new FaceRecognitionError({
      category: ErrorCategory.PROCESSING,
      severity: ErrorSeverity.MEDIUM,
      originalError,
      metadata: { operation, ...metadata },
      retryable: true,
      userMessage: 'Image processing failed. Please try with a clearer photo.',
      technicalMessage: `Processing error during ${operation}: ${originalError.message}`
    });
  },

  configurationError: (message: string, config?: string, metadata?: Record<string, any>): FaceRecognitionError => {
    return new FaceRecognitionError({
      category: ErrorCategory.CONFIGURATION,
      severity: ErrorSeverity.CRITICAL,
      metadata: { config, ...metadata },
      retryable: false,
      userMessage: 'Face recognition system is not properly configured. Please contact support.',
      technicalMessage: `Configuration error${config ? ` in ${config}` : ''}: ${message}`
    });
  }
};

// Retry mechanism with exponential backoff
export class RetryManager {
  static async withRetry<T>(
    operation: () => Promise<T>,
    options: {
      maxAttempts?: number;
      initialDelay?: number;
      maxDelay?: number;
      backoffMultiplier?: number;
      shouldRetry?: (error: Error) => boolean;
    } = {}
  ): Promise<T> {
    const {
      maxAttempts = 3,
      initialDelay = 1000,
      maxDelay = 10000,
      backoffMultiplier = 2,
      shouldRetry = (error) => error instanceof FaceRecognitionError ? error.retryable : true
    } = options;

    let lastError: Error;
    let delay = initialDelay;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await operation();
      } catch (error) {
        lastError = error instanceof Error ? error : new Error('Unknown error');
        
        if (attempt === maxAttempts || !shouldRetry(lastError)) {
          throw lastError;
        }

        // Wait before retry
        await new Promise(resolve => setTimeout(resolve, delay));
        
        // Increase delay for next attempt
        delay = Math.min(delay * backoffMultiplier, maxDelay);
      }
    }

    throw lastError!;
  }
}

// Global error handler
export const handleFaceRecognitionError = (error: Error | FaceRecognitionError, context?: Partial<ErrorContext>): string => {
  const logger = ErrorLogger.getInstance();
  
  if (error instanceof FaceRecognitionError) {
    return logger.log(error);
  }

  // Convert generic error to FaceRecognitionError
  const faceError = new FaceRecognitionError({
    category: context?.category || ErrorCategory.PROCESSING,
    severity: context?.severity || ErrorSeverity.MEDIUM,
    originalError: error,
    metadata: context?.metadata,
    userId: context?.userId,
    sessionId: context?.sessionId,
    retryable: context?.retryable !== false,
    userMessage: context?.userMessage || 'An unexpected error occurred. Please try again.',
    technicalMessage: context?.technicalMessage || error.message
  });

  return logger.log(faceError);
};