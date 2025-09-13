'use client';

import React, { useState, useEffect, useRef } from 'react';
import { 
  Camera, 
  UserCheck, 
  AlertCircle, 
  Loader2, 
  Clock, 
  CheckCircle2, 
  XCircle,
  RefreshCw,
  Zap,
  Shield,
  Eye,
  Timer,
  MapPin,
  BookOpen,
  User
} from 'lucide-react';
import { facePPService } from '@/lib/facepp';
import { performanceMonitor } from '@/lib/faceRecognitionOptimizations';

interface AttendanceSession {
  id: string;
  subject: string;
  faculty_name: string;
  start_time: string;
  attendee_count: number;
  room?: string;
  duration_minutes: number;
}

interface AttendanceMarkerProps {
  session: AttendanceSession;
  onAttendanceMarked: (result: any) => void;
  onError: (error: string) => void;
}

export default function AttendanceMarker({ 
  session, 
  onAttendanceMarked, 
  onError 
}: AttendanceMarkerProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [isSupported, setIsSupported] = useState(false);
  const [cameraPermission, setCameraPermission] = useState<PermissionState>('prompt');
  const [attendanceMarked, setAttendanceMarked] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [guidanceMessage, setGuidanceMessage] = useState('');
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [faceDetected, setFaceDetected] = useState(false);
  const [confidenceScore, setConfidenceScore] = useState<number | null>(null);
  const [processingStage, setProcessingStage] = useState('');
  const [canMarkAttendance, setCanMarkAttendance] = useState<any>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    initializeSystem();
    checkAttendanceEligibility();
    
    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [session.id]);

  const initializeSystem = async () => {
    try {
      setIsInitializing(true);
      
      // Check if Face++ is supported
      const supported = facePPService.isSupported();
      setIsSupported(supported);
      
      if (!supported) {
        onError('Face recognition not supported on this device. Please use a modern browser.');
        return;
      }

      // Check camera permission
      const permission = await facePPService.getCameraPermission();
      setCameraPermission(permission);
      
    } catch (error: any) {
      console.error('System initialization error:', error);
      onError('Failed to initialize face recognition system.');
    } finally {
      setIsInitializing(false);
    }
  };

  const checkAttendanceEligibility = async () => {
    try {
      const response = await fetch(`/api/student/attendance/mark?sessionId=${session.id}`);
      const result = await response.json();
      
      if (result.success) {
        setCanMarkAttendance(result);
      } else {
        console.warn('Attendance eligibility check failed:', result.error);
      }
    } catch (error) {
      console.error('Failed to check attendance eligibility:', error);
    }
  };

  const startCameraPreview = async () => {
    if (!videoRef.current) return;
    
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640, min: 480 },
          height: { ideal: 480, min: 360 },
          facingMode: 'user'
        }
      });
      
      setStream(mediaStream);
      videoRef.current.srcObject = mediaStream;
      setShowCamera(true);
      
      // Start face detection preview
      startFaceDetectionPreview(mediaStream);
      
      // Start guidance system
      startGuidanceSystem();
      
    } catch (error: any) {
      console.error('Camera preview error:', error);
      onError('Failed to start camera. Please check camera permissions.');
    }
  };

  const startFaceDetectionPreview = (mediaStream: MediaStream) => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const detectFaces = () => {
      if (video.readyState === 4 && !isLoading) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        ctx.drawImage(video, 0, 0);
        
        // Simple face detection simulation (in production, use actual face detection)
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const hasEnoughLight = checkImageBrightness(imageData);
        const hasFace = simulateFaceDetection(imageData);
        
        setFaceDetected(hasEnoughLight && hasFace);
      }
      
      if (showCamera && !isLoading) {
        requestAnimationFrame(detectFaces);
      }
    };
    
    video.addEventListener('loadeddata', () => {
      detectFaces();
    });
  };

  const checkImageBrightness = (imageData: ImageData): boolean => {
    const data = imageData.data;
    let totalBrightness = 0;
    const sampleSize = Math.min(data.length, 10000); // Sample pixels
    
    for (let i = 0; i < sampleSize; i += 4) {
      const brightness = (data[i] + data[i + 1] + data[i + 2]) / 3;
      totalBrightness += brightness;
    }
    
    const avgBrightness = totalBrightness / (sampleSize / 4);
    return avgBrightness > 50 && avgBrightness < 220; // Good lighting range
  };

  const simulateFaceDetection = (imageData: ImageData): boolean => {
    // Simplified face detection simulation
    // In production, you might use a client-side face detection library
    const data = imageData.data;
    const width = imageData.width;
    const height = imageData.height;
    
    // Look for face-like patterns in the center region
    const centerX = Math.floor(width / 2);
    const centerY = Math.floor(height / 2);
    const regionSize = Math.min(width, height) / 4;
    
    let facePixels = 0;
    let totalPixels = 0;
    
    for (let y = centerY - regionSize; y < centerY + regionSize; y++) {
      for (let x = centerX - regionSize; x < centerX + regionSize; x++) {
        if (x >= 0 && x < width && y >= 0 && y < height) {
          const index = (y * width + x) * 4;
          const r = data[index];
          const g = data[index + 1];
          const b = data[index + 2];
          
          // Look for skin-like colors
          if (r > 95 && g > 40 && b > 20 && r > g && r > b) {
            facePixels++;
          }
          totalPixels++;
        }
      }
    }
    
    const faceRatio = facePixels / totalPixels;
    return faceRatio > 0.1; // At least 10% face-like pixels
  };

  const startGuidanceSystem = () => {
    const messages = [
      'Position your face in the center of the frame',
      'Ensure good lighting on your face',
      'Look directly at the camera',
      'Keep your face steady and avoid movement',
      'Remove glasses or masks if possible'
    ];
    
    let messageIndex = 0;
    const interval = setInterval(() => {
      if (!showCamera || isLoading) {
        clearInterval(interval);
        return;
      }
      
      setGuidanceMessage(messages[messageIndex]);
      messageIndex = (messageIndex + 1) % messages.length;
    }, 3000);
    
    // Clear guidance after successful detection or 15 seconds
    setTimeout(() => {
      clearInterval(interval);
      if (!isLoading) setGuidanceMessage('');
    }, 15000);
  };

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

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    setShowCamera(false);
    setFaceDetected(false);
    setGuidanceMessage('');
  };

  const captureAndMarkAttendance = async () => {
    if (!videoRef.current || !canvasRef.current) {
      onError('Camera not ready. Please try again.');
      return;
    }

    setIsLoading(true);
    setProcessingStage('Preparing for capture...');

    try {
      // Show countdown
      setGuidanceMessage('Get ready for capture...');
      setProcessingStage('Starting countdown...');
      startCountdown(3);
      
      await new Promise(resolve => setTimeout(resolve, 3000));

      // Capture image
      setProcessingStage('Capturing image...');
      const canvas = canvasRef.current;
      const video = videoRef.current;
      
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      
      const ctx = canvas.getContext('2d')!;
      ctx.drawImage(video, 0, 0);
      
      // Convert to base64
      const imageData = canvas.toDataURL('image/jpeg', 0.8);
      
      // Stop camera preview
      stopCamera();
      
      setProcessingStage('Analyzing face...');
      
      // Send to API for attendance marking
      const response = await fetch('/api/student/attendance/mark', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sessionId: session.id,
          faceImage: imageData
        }),
      });

      const result = await response.json();

      if (response.ok && result.success) {
        setConfidenceScore(result.attendanceRecord.confidence);
        setAttendanceMarked(true);
        setProcessingStage('Attendance marked successfully!');
        onAttendanceMarked(result);
      } else {
        throw new Error(result.error || 'Failed to mark attendance');
      }

    } catch (error: any) {
      console.error('Attendance marking error:', error);
      setProcessingStage('');
      
      let userMessage = error.message;
      
      if (error.message?.includes('Face not recognized')) {
        userMessage = 'Face not recognized. Please ensure good lighting and try again.';
      } else if (error.message?.includes('already marked')) {
        userMessage = 'Attendance already marked for this session.';
        setAttendanceMarked(true);
      } else if (error.message?.includes('not registered')) {
        userMessage = 'Face not registered. Please complete face registration first.';
      }
      
      onError(userMessage);
      
    } finally {
      setIsLoading(false);
    }
  };

  const handleRetry = async () => {
    setAttendanceMarked(false);
    setConfidenceScore(null);
    setProcessingStage('');
    await startCameraPreview();
  };

  // Render loading state
  if (isInitializing) {
    return (
      <div className="flex flex-col items-center p-6 bg-blue-50 border border-blue-200 rounded-lg">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600 mb-3" />
        <p className="text-sm text-blue-800">Initializing biometric system...</p>
      </div>
    );
  }

  // Render unsupported state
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

  // Render ineligible state
  if (canMarkAttendance && !canMarkAttendance.canMarkAttendance) {
    const { conditions, requirements } = canMarkAttendance;
    
    return (
      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6">
        <div className="flex items-center mb-4">
          <AlertCircle className="w-8 h-8 text-yellow-600 mr-3" />
          <h3 className="text-lg font-semibold text-yellow-800">Cannot Mark Attendance</h3>
        </div>
        
        <div className="space-y-2 text-sm text-yellow-700">
          {requirements.faceRegistrationRequired && (
            <p>• Face registration required - Please register your face first</p>
          )}
          {requirements.sessionEnded && (
            <p>• Session has ended or is not active</p>
          )}
          {requirements.alreadyCompleted && (
            <p>• Attendance already marked for this session</p>
          )}
        </div>
      </div>
    );
  }

  // Render success state
  if (attendanceMarked) {
    return (
      <div className="bg-green-50 border border-green-200 rounded-lg p-6">
        <div className="flex flex-col items-center text-center">
          <div className="relative mb-4">
            <CheckCircle2 className="w-16 h-16 text-green-600" />
            <Shield className="absolute -top-1 -right-1 w-6 h-6 text-green-500" />
          </div>
          
          <h3 className="text-xl font-bold text-green-800 mb-2">
            Attendance Marked Successfully!
          </h3>
          
          <div className="space-y-2 text-sm text-green-700 mb-4">
            <p className="flex items-center justify-center">
              <BookOpen className="w-4 h-4 mr-1" />
              {session.subject}
            </p>
            <p className="flex items-center justify-center">
              <User className="w-4 h-4 mr-1" />
              {session.faculty_name}
            </p>
            {confidenceScore && (
              <p className="flex items-center justify-center">
                <Zap className="w-4 h-4 mr-1" />
                Confidence: {confidenceScore.toFixed(1)}%
              </p>
            )}
            <p className="flex items-center justify-center">
              <Clock className="w-4 h-4 mr-1" />
              {new Date().toLocaleTimeString()}
            </p>
          </div>

          <div className="flex gap-2">
            <button
              onClick={handleRetry}
              className="px-4 py-2 bg-green-100 text-green-700 rounded-md hover:bg-green-200 transition-colors text-sm"
            >
              <RefreshCw className="w-4 h-4 mr-1 inline" />
              Mark Again
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Render main interface
  return (
    <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
      {/* Session Header */}
      <div className="bg-gradient-to-r from-blue-500 to-blue-600 text-white p-4">
        <h3 className="font-semibold text-lg mb-2">{session.subject}</h3>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div className="flex items-center">
            <User className="w-4 h-4 mr-2" />
            {session.faculty_name}
          </div>
          <div className="flex items-center">
            <Clock className="w-4 h-4 mr-2" />
            {new Date(session.start_time).toLocaleTimeString()}
          </div>
          {session.room && (
            <div className="flex items-center">
              <MapPin className="w-4 h-4 mr-2" />
              {session.room}
            </div>
          )}
          <div className="flex items-center">
            <UserCheck className="w-4 h-4 mr-2" />
            {session.attendee_count} present
          </div>
        </div>
      </div>

      <div className="p-6">
        {/* Camera Preview */}
        {showCamera && (
          <div className="relative mb-6 bg-black rounded-lg overflow-hidden">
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
              <div className={`w-48 h-48 border-2 rounded-full transition-colors ${
                faceDetected ? 'border-green-400' : 'border-white border-dashed'
              } opacity-70`}>
                {faceDetected && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <CheckCircle2 className="w-8 h-8 text-green-400" />
                  </div>
                )}
              </div>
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
            {(guidanceMessage || processingStage) && (
              <div className="absolute bottom-4 left-4 right-4">
                <div className="bg-black bg-opacity-70 text-white text-sm p-3 rounded text-center">
                  {processingStage || guidanceMessage}
                  {isLoading && <Loader2 className="inline w-4 h-4 ml-2 animate-spin" />}
                </div>
              </div>
            )}

            {/* Face detection indicator */}
            <div className="absolute top-4 right-4">
              <div className={`flex items-center px-3 py-1 rounded-full text-xs font-medium ${
                faceDetected 
                  ? 'bg-green-500 text-white' 
                  : 'bg-red-500 text-white'
              }`}>
                <Eye className="w-3 h-3 mr-1" />
                {faceDetected ? 'Face Detected' : 'No Face'}
              </div>
            </div>
          </div>
        )}

        {/* Camera Permission Warning */}
        {cameraPermission === 'denied' && (
          <div className="mb-4 p-4 bg-yellow-50 border border-yellow-200 rounded-md">
            <div className="flex items-center">
              <AlertCircle className="w-5 h-5 text-yellow-600 mr-2" />
              <p className="text-sm text-yellow-800">
                Camera permission is required for biometric attendance. Please enable camera access and refresh the page.
              </p>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="space-y-3">
          {!showCamera && !attendanceMarked && (
            <button
              onClick={startCameraPreview}
              disabled={isLoading || cameraPermission === 'denied'}
              className="w-full flex items-center justify-center px-6 py-3 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
            >
              <Camera className="w-5 h-5 mr-2" />
              Start Face Recognition
            </button>
          )}

          {showCamera && !isLoading && (
            <div className="flex gap-3">
              <button
                onClick={captureAndMarkAttendance}
                disabled={!faceDetected}
                className="flex-1 flex items-center justify-center px-6 py-3 bg-green-600 text-white font-medium rounded-lg hover:bg-green-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
              >
                <UserCheck className="w-5 h-5 mr-2" />
                Mark Attendance
              </button>
              <button
                onClick={stopCamera}
                className="px-4 py-3 bg-gray-600 text-white font-medium rounded-lg hover:bg-gray-700 transition-colors"
              >
                Cancel
              </button>
            </div>
          )}

          {isLoading && (
            <div className="w-full flex items-center justify-center px-6 py-3 bg-blue-100 text-blue-700 rounded-lg">
              <Loader2 className="w-5 h-5 mr-2 animate-spin" />
              {processingStage || 'Processing...'}
            </div>
          )}
        </div>

        {/* Instructions */}
        <div className="mt-6 p-4 bg-gray-50 rounded-lg">
          <h4 className="font-medium text-gray-900 mb-2">Instructions:</h4>
          <ul className="text-sm text-gray-600 space-y-1">
            <li>• Ensure your face is clearly visible and well-lit</li>
            <li>• Look directly at the camera</li>
            <li>• Remove glasses or masks if possible</li>
            <li>• Keep your face steady during capture</li>
          </ul>
        </div>
      </div>
    </div>
  );
}