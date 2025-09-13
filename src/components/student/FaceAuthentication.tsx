'use client';

import React, { useState, useEffect, useRef } from 'react';
import { 
  Camera, 
  UserCheck, 
  AlertCircle, 
  Loader2, 
  Scan, 
  Eye, 
  Shield, 
  Timer, 
  RefreshCw,
  CheckCircle2,
  XCircle,
  Zap
} from 'lucide-react';
import { facePPService } from '@/lib/facepp';
import { FaceIOResult } from '@/types';
import { performanceMonitor } from '@/lib/faceRecognitionOptimizations';
import { ErrorLogger } from '@/lib/errorHandling';

interface FaceAuthenticationProps {
  storedFaceToken: string;
  onSuccess: (result: FaceIOResult) => void;
  onError: (error: string) => void;
  isRequired?: boolean;
  userId?: string;
  showPreview?: boolean;
  guidanceEnabled?: boolean;
}

export default function FaceAuthentication({ 
  storedFaceToken, 
  onSuccess, 
  onError, 
  isRequired = true,
  userId,
  showPreview = true,
  guidanceEnabled = true
}: FaceAuthenticationProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [isSupported, setIsSupported] = useState(false);
  const [cameraPermission, setCameraPermission] = useState<PermissionState>('prompt');
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [showPreviewMode, setShowPreviewMode] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [guidanceMessage, setGuidanceMessage] = useState('');
  const [performanceStats, setPerformanceStats] = useState<any>(null);
  const [antiSpoofingStatus, setAntiSpoofingStatus] = useState<{
    checking: boolean;
    passed?: boolean;
    message?: string;
  }>({ checking: false });
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    initializeFaceAuth();
  }, []);

  const initializeFaceAuth = async () => {
    try {
      setIsInitializing(true);
      
      // Check if Face++ is supported
      const supported = facePPService.isSupported();
      setIsSupported(supported);
      
      if (!supported) {
        onError('Your device does not support face recognition. Please use a modern browser with camera access.');
        return;
      }

      // Check camera permission
      const permission = await facePPService.getCameraPermission();
      setCameraPermission(permission);
      
    } catch (error: any) {
      console.error('Face++ initialization error:', error);
      onError('Failed to initialize face recognition system.');
    } finally {
      setIsInitializing(false);
    }
  };

  // Start camera preview
  const startCameraPreview = async () => {
    if (!videoRef.current) return;
    
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user'
        }
      });
      
      streamRef.current = stream;
      videoRef.current.srcObject = stream;
      setShowPreviewMode(true);
      
      if (guidanceEnabled) {
        startGuidanceSystem();
      }
    } catch (error: any) {
      console.error('Camera preview error:', error);
      onError('Failed to start camera preview. Please check camera permissions.');
    }
  };
  
  // Stop camera preview
  const stopCameraPreview = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setShowPreviewMode(false);
  };
  
  // Guidance system for better face positioning
  const startGuidanceSystem = () => {
    const guidanceMessages = [
      'Position your face in the center of the frame',
      'Make sure your face is well-lit',
      'Look directly at the camera',
      'Keep your face steady and avoid movement'
    ];
    
    let messageIndex = 0;
    const interval = setInterval(() => {
      setGuidanceMessage(guidanceMessages[messageIndex]);
      messageIndex = (messageIndex + 1) % guidanceMessages.length;
    }, 2000);
    
    // Clear guidance after 10 seconds
    setTimeout(() => {
      clearInterval(interval);
      setGuidanceMessage('');
    }, 10000);
  };
  
  // Countdown before capture
  const startCountdown = (seconds: number) => {
    setCountdown(seconds);
    const interval = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          clearInterval(interval);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const handleFaceAuthentication = async () => {
    if (!isSupported) {
      onError('Face recognition is not supported on this device.');
      return;
    }

    if (!storedFaceToken) {
      onError('No face data found. Please register your face first.');
      return;
    }

    setIsLoading(true);
    setAntiSpoofingStatus({ checking: true, message: 'Checking for liveness...' });

    try {
      // Start countdown if preview is enabled
      if (showPreview && showPreviewMode) {
        setGuidanceMessage('Get ready for capture...');
        startCountdown(3);
        await new Promise(resolve => setTimeout(resolve, 3000));
      }
      
      // Capture image from camera
      const imageFile = await facePPService.captureImage();
      
      // Update anti-spoofing status
      setAntiSpoofingStatus({ checking: true, message: 'Verifying identity...' });
      
      // Authenticate the face using Face++ with enhanced security
      const result = await performanceMonitor.measureOperation(
        'student_authentication',
        async () => await facePPService.authenticateFace(imageFile, storedFaceToken, userId),
        { userId }
      );
      
      // Check anti-spoofing results
      const antiSpoofingPassed = result.details?.antiSpoofing?.passed ?? true;
      setAntiSpoofingStatus({
        checking: false,
        passed: antiSpoofingPassed,
        message: antiSpoofingPassed ? 'Liveness verified' : 'Liveness check failed'
      });
      
      // Update performance stats
      const stats = performanceMonitor.getPerformanceReport(60 * 1000); // Last minute
      setPerformanceStats(stats);
      
      setIsAuthenticated(true);
      onSuccess(result);
      
      // Log successful authentication
      ErrorLogger.getInstance().log({
        category: 'authentication' as any,
        severity: 'low' as any,
        userMessage: 'Face authentication successful',
        metadata: {
          userId,
          confidence: result.details?.confidence,
          antiSpoofingPassed,
          deviceKnown: result.details?.security?.isKnownDevice
        }
      });
      
    } catch (error: any) {
      console.error('Face authentication error:', error);
      
      setAntiSpoofingStatus({
        checking: false,
        passed: false,
        message: 'Authentication failed'
      });
      
      // Enhanced error handling based on error type
      let userMessage = error.message || 'Face authentication failed. Please try again.';
      
      if (error.message?.includes('rate limit') || error.message?.includes('too many')) {
        userMessage = error.message; // Pass through rate limit messages as-is
      } else if (error.message?.includes('not recognized') || error.message?.includes('confidence')) {
        userMessage = 'Face not recognized. Please ensure good lighting and try again.';
      } else if (error.message?.includes('spoofing') || error.message?.includes('liveness')) {
        userMessage = 'Please use your live face and ensure you\'re looking directly at the camera.';
      }
      
      onError(userMessage);
    } finally {
      setIsLoading(false);
      stopCameraPreview();
    }
  };

  const handleRetryAuthentication = async () => {
    setIsAuthenticated(false);
    await handleFaceAuthentication();
  };

  if (isInitializing) {
    return (
      <div className="flex flex-col items-center p-6 bg-blue-50 border border-blue-200 rounded-lg">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600 mb-3" />
        <p className="text-sm text-blue-800">Initializing face recognition...</p>
      </div>
    );
  }

  if (!isSupported) {
    return (
      <div className="flex flex-col items-center p-6 bg-red-50 border border-red-200 rounded-lg">
        <AlertCircle className="w-8 h-8 text-red-600 mb-3" />
        <p className="text-sm text-red-800 text-center">
          Face recognition is not supported on this device. Please use a modern browser with camera access.
        </p>
      </div>
    );
  }

  if (isAuthenticated) {
    return (
      <div className="flex flex-col items-center p-6 bg-green-50 border border-green-200 rounded-lg">
        <UserCheck className="w-12 h-12 text-green-600 mb-3" />
        <p className="text-lg font-semibold text-green-800 mb-2">Authentication Successful!</p>
        <p className="text-sm text-green-700 text-center mb-4">
          Your face has been verified. Attendance marked successfully.
        </p>
        <button
          onClick={handleRetryAuthentication}
          className="px-4 py-2 bg-green-600 text-white text-sm rounded-md hover:bg-green-700 transition-colors"
          disabled={isLoading}
        >
          Authenticate Again
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-md mx-auto">
      {/* Camera Preview */}
      {showPreview && showPreviewMode && (
        <div className="relative mb-4 bg-black rounded-lg overflow-hidden">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-64 object-cover"
          />
          <canvas
            ref={canvasRef}
            className="hidden"
          />
          
          {/* Face detection overlay */}
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-48 h-48 border-2 border-white border-dashed rounded-full opacity-70" />
          </div>
          
          {/* Countdown overlay */}
          {countdown > 0 && (
            <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center">
              <div className="text-white text-6xl font-bold animate-pulse">
                {countdown}
              </div>
            </div>
          )}
          
          {/* Guidance message */}
          {guidanceMessage && (
            <div className="absolute bottom-4 left-4 right-4">
              <div className="bg-black bg-opacity-70 text-white text-sm p-2 rounded text-center">
                {guidanceMessage}
              </div>
            </div>
          )}
        </div>
      )}
      
      <div className="flex flex-col items-center p-6 border border-gray-200 rounded-lg bg-white shadow-sm">
        {/* Status Icon */}
        <div className="relative mb-4">
          {isAuthenticated ? (
            <UserCheck className="w-12 h-12 text-green-600" />
          ) : isLoading ? (
            <div className="relative">
              <Scan className="w-12 h-12 text-blue-600 animate-pulse" />
              <Loader2 className="absolute -top-1 -right-1 w-4 h-4 animate-spin text-blue-600" />
            </div>
          ) : (
            <Scan className="w-12 h-12 text-gray-600" />
          )}
          
          {/* Anti-spoofing indicator */}
          {antiSpoofingStatus.checking && (
            <Shield className="absolute -bottom-1 -right-1 w-5 h-5 text-orange-500 animate-pulse" />
          )}
          {antiSpoofingStatus.passed === true && (
            <CheckCircle2 className="absolute -bottom-1 -right-1 w-5 h-5 text-green-500" />
          )}
          {antiSpoofingStatus.passed === false && (
            <XCircle className="absolute -bottom-1 -right-1 w-5 h-5 text-red-500" />
          )}
        </div>
        
        <h3 className="text-lg font-semibold text-gray-900 mb-2">
          Face Authentication {isRequired && <span className="text-red-500">*</span>}
        </h3>
        
        {/* Status Messages */}
        {isAuthenticated ? (
          <div className="text-center mb-4">
            <p className="text-green-700 font-medium mb-2">✓ Identity Verified Successfully</p>
            {performanceStats && (
              <div className="text-xs text-gray-500">
                Response time: {performanceStats.operations.student_authentication?.avgTime?.toFixed(0) || 'N/A'}ms
              </div>
            )}
          </div>
        ) : antiSpoofingStatus.checking ? (
          <div className="text-center mb-4">
            <p className="text-orange-600 font-medium mb-1">
              <Loader2 className="inline w-4 h-4 animate-spin mr-1" />
              {antiSpoofingStatus.message}
            </p>
          </div>
        ) : (
          <p className="text-sm text-gray-600 text-center mb-4">
            {cameraPermission === 'denied'
              ? 'Camera permission is required for face authentication.'
              : 'Look directly at the camera to verify your identity and mark your attendance.'
            }
          </p>
        )}
        
        {/* Camera Permission Warning */}
        {cameraPermission === 'denied' && (
          <div className="mb-4 p-3 bg-yellow-50 border border-yellow-200 rounded-md w-full">
            <p className="text-sm text-yellow-800 text-center">
              <AlertCircle className="inline w-4 h-4 mr-1" />
              Please enable camera access in your browser settings and refresh the page.
            </p>
          </div>
        )}
        
        {/* Action Buttons */}
        <div className="flex flex-col gap-3 w-full">
          {!isAuthenticated && (
            <>
              {showPreview && !showPreviewMode && (
                <button
                  onClick={startCameraPreview}
                  disabled={isLoading || cameraPermission === 'denied'}
                  className="flex items-center justify-center px-4 py-2 bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200 transition-colors disabled:opacity-50"
                >
                  <Eye className="w-4 h-4 mr-2" />
                  Preview Camera
                </button>
              )}
              
              <button
                onClick={handleFaceAuthentication}
                disabled={isLoading || cameraPermission === 'denied'}
                className="flex items-center justify-center px-6 py-3 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin mr-2" />
                    {antiSpoofingStatus.checking ? 'Verifying...' : 'Authenticating Face...'}
                  </>
                ) : (
                  <>
                    <Camera className="w-5 h-5 mr-2" />
                    Verify Face & Mark Attendance
                  </>
                )}
              </button>
            </>
          )}
          
          {isAuthenticated && (
            <button
              onClick={handleRetryAuthentication}
              className="flex items-center justify-center px-4 py-2 bg-green-100 text-green-700 rounded-md hover:bg-green-200 transition-colors"
            >
              <RefreshCw className="w-4 h-4 mr-2" />
              Authenticate Again
            </button>
          )}
          
          {!isRequired && !isAuthenticated && (
            <button
              onClick={() => onSuccess({ 
                facialId: 'manual_attendance', 
                timestamp: Date.now(), 
                details: { manual: true, reason: 'User skipped face authentication' } 
              })}
              className="text-sm text-gray-500 hover:text-gray-700 underline"
            >
              Skip face authentication (manual attendance)
            </button>
          )}
        </div>
        
        {/* Performance Stats (Development) */}
        {process.env.NODE_ENV === 'development' && performanceStats && (
          <div className="mt-4 p-2 bg-gray-50 rounded text-xs text-gray-600 w-full">
            <div className="font-medium mb-1">Performance Stats:</div>
            <div>Success Rate: {(performanceStats.overall.avgSuccessRate * 100).toFixed(1)}%</div>
            <div>Cache Hit Rate: {(performanceStats.overall.avgCacheHitRate * 100).toFixed(1)}%</div>
          </div>
        )}
      </div>
    </div>
  );
}
