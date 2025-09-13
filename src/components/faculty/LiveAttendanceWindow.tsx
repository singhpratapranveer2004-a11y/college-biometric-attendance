'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Camera, Play, Square, Users, CheckCircle, Clock, Settings, AlertCircle, X } from 'lucide-react';
import { facePPService } from '@/lib/facepp';

interface AttendanceRecord {
  studentId: string;
  studentName: string;
  timestamp: Date;
  status: 'present';
  enrollmentId: string;
  markedByFaceRecognition: boolean;
  confidenceScore?: number;
}

interface ToastNotification {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info';
  timestamp: Date;
}

interface LiveAttendanceWindowProps {
  onAttendanceMarked: () => void;
}

export default function LiveAttendanceWindow({ onAttendanceMarked }: LiveAttendanceWindowProps) {
  const [isSessionActive, setIsSessionActive] = useState(false);
  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceRecord[]>([]);
  const [currentSubject, setCurrentSubject] = useState('');
  const [sessionDuration, setSessionDuration] = useState(0);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [recognitionEnabled, setRecognitionEnabled] = useState(false);
  const [isProcessingFace, setIsProcessingFace] = useState(false);
  const [faceDetected, setFaceDetected] = useState(false);
  const [toastNotifications, setToastNotifications] = useState<ToastNotification[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sessionStartTime = useRef<Date | null>(null);
  const faceRecognitionInterval = useRef<NodeJS.Timeout | null>(null);

  // Toast notification helper
  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const toast: ToastNotification = {
      id: Date.now().toString(),
      message,
      type,
      timestamp: new Date()
    };
    
    setToastNotifications(prev => [...prev, toast]);
    
    // Auto remove after 5 seconds
    setTimeout(() => {
      setToastNotifications(prev => prev.filter(t => t.id !== toast.id));
    }, 5000);
  }, []);

  // Session timer effect
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isSessionActive && sessionStartTime.current) {
      interval = setInterval(() => {
        const now = new Date();
        const start = sessionStartTime.current!;
        const diff = Math.floor((now.getTime() - start.getTime()) / 1000);
        setSessionDuration(diff);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isSessionActive]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (faceRecognitionInterval.current) {
        clearInterval(faceRecognitionInterval.current);
      }
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [stream]);


  // Mark student attendance
  const markStudentAttendance = useCallback(async (studentEnrollmentId: string, confidence: number) => {
    if (!currentSessionId) return;
    
    // Check if student already marked attendance
    const alreadyMarked = attendanceRecords.some(record => record.enrollmentId === studentEnrollmentId);
    if (alreadyMarked) return;

    try {
      const response = await fetch('/api/faculty/attendance/mark', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sessionId: currentSessionId,
          studentEnrollmentId,
          subject: currentSubject,
          confidenceScore: confidence,
          markedByFaceRecognition: true
        }),
      });

      if (response.ok) {
        const result = await response.json();
        const studentName = result.data.studentName;
        
        // Add to local records
        const newRecord: AttendanceRecord = {
          studentId: result.data.studentId,
          studentName,
          enrollmentId: studentEnrollmentId,
          timestamp: new Date(),
          status: 'present',
          markedByFaceRecognition: true,
          confidenceScore: confidence
        };
        
        setAttendanceRecords(prev => [...prev, newRecord]);
        showToast(`✅ Attendance marked for ${studentName}`, 'success');
      }
    } catch (error) {
      console.error('Error marking attendance:', error);
    }
  }, [currentSessionId, attendanceRecords, currentSubject, showToast]);

  // Face detection and recognition
  const detectAndRecognizeFace = useCallback(async () => {
    if (!videoRef.current || !canvasRef.current || !recognitionEnabled || isProcessingFace) {
      return;
    }

    try {
      setIsProcessingFace(true);
      const video = videoRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      
      if (!ctx) return;

      // Set canvas size to match video
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      
      // Draw current frame to canvas
      ctx.drawImage(video, 0, 0);
      
      // Convert to base64 for face detection
      const imageData = canvas.toDataURL('image/jpeg', 0.8);
      const base64Data = imageData.split(',')[1];
      
      // Call Face++ API for detection and recognition
      const detectionResult = await facePPService.detectFace(base64Data);
      
      if (detectionResult && detectionResult.length > 0) {
        setFaceDetected(true);
        
        // Draw bounding box around detected face
        const face = detectionResult[0];
        const rect = face.face_rectangle;
        
        ctx.strokeStyle = '#10B981';
        ctx.lineWidth = 3;
        ctx.strokeRect(rect.left, rect.top, rect.width, rect.height);
        
        // Try to recognize the student
        const faceToken = face.face_token;
        const recognitionResult = await facePPService.searchFace(faceToken);
        
        if (recognitionResult.results && recognitionResult.results.length > 0) {
          const match = recognitionResult.results[0];
          if (match.confidence > 80) { // 80% confidence threshold
            await markStudentAttendance(match.user_id, match.confidence);
          } else {
            // Show low confidence warning
            showToast(`Face detected but confidence too low (${match.confidence.toFixed(1)}%)`, 'info');
          }
        } else {
          // No matching student found
          showToast('Face detected but no matching student found', 'info');
        }
      } else {
        setFaceDetected(false);
        // Clear any previous bounding boxes
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(video, 0, 0);
      }
    } catch (error) {
      console.error('Face detection error:', error);
    } finally {
      setIsProcessingFace(false);
    }
  }, [recognitionEnabled, isProcessingFace, markStudentAttendance, showToast]);

  const startCamera = async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user'
        }
      });
      
      setStream(mediaStream);
      
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        await videoRef.current.play();
        
        // Start face recognition when camera is ready
        if (recognitionEnabled) {
          faceRecognitionInterval.current = setInterval(detectAndRecognizeFace, 2000); // Every 2 seconds
        }
      }
    } catch (error) {
      console.error('Failed to access camera:', error);
      showToast('Failed to access camera. Please ensure camera permissions are granted.', 'error');
    }
  };

  const stopCamera = () => {
    // Stop face recognition
    if (faceRecognitionInterval.current) {
      clearInterval(faceRecognitionInterval.current);
      faceRecognitionInterval.current = null;
    }
    
    // Stop camera stream
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    
    setFaceDetected(false);
    setIsProcessingFace(false);
  };

  const startSession = async () => {
    if (!currentSubject.trim()) {
      showToast('Please enter a subject name', 'error');
      return;
    }

    try {
      setSessionError(null);
      
      const response = await fetch('/api/faculty/attendance/start', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ subject: currentSubject }),
      });

      const result = await response.json();
      
      if (response.ok && result.success) {
        // Set session state
        setIsSessionActive(true);
        setCurrentSessionId(result.data.id);
        sessionStartTime.current = new Date();
        setAttendanceRecords([]);
        setRecognitionEnabled(true);
        
        // Start camera and face recognition
        await startCamera();
        
        showToast(`Session started for ${currentSubject}`, 'success');
      } else {
        const errorMsg = result.error || 'Failed to start session';
        setSessionError(errorMsg);
        showToast(errorMsg, 'error');
      }
    } catch (error) {
      console.error('Failed to start session:', error);
      const errorMsg = 'Failed to start attendance session';
      setSessionError(errorMsg);
      showToast(errorMsg, 'error');
    }
  };

  const endSession = async () => {
    if (!currentSessionId) {
      showToast('No active session to end', 'error');
      return;
    }

    try {
      const response = await fetch('/api/faculty/attendance/end', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ 
          sessionId: currentSessionId,
          subject: currentSubject,
          attendanceRecords: attendanceRecords.map(record => ({
            studentId: record.studentId,
            enrollmentId: record.enrollmentId,
            timestamp: record.timestamp,
            status: record.status,
            markedByFaceRecognition: record.markedByFaceRecognition,
            confidenceScore: record.confidenceScore
          }))
        }),
      });

      const result = await response.json();
      
      if (response.ok && result.success) {
        // Reset session state
        setIsSessionActive(false);
        setCurrentSessionId(null);
        setRecognitionEnabled(false);
        sessionStartTime.current = null;
        setSessionDuration(0);
        setSessionError(null);
        
        // Stop camera and cleanup
        stopCamera();
        
        // Show summary
        const presentCount = attendanceRecords.length;
        const absentCount = result.data?.absentCount || 0;
        showToast(`Session ended. Present: ${presentCount}, Absent: ${absentCount}`, 'info');
        
        // Clear records and allow new session
        setTimeout(() => {
          setAttendanceRecords([]);
          setCurrentSubject('');
        }, 2000);
        
        onAttendanceMarked();
      } else {
        const errorMsg = result.error || 'Failed to end session';
        showToast(errorMsg, 'error');
      }
    } catch (error) {
      console.error('Failed to end session:', error);
      showToast('Failed to end attendance session', 'error');
    }
  };

  const simulateAttendanceMarking = () => {
    // Simulate a student marking attendance
    const demoStudents = [
      { id: 'STU001', name: 'John Doe' },
      { id: 'STU002', name: 'Jane Smith' },
      { id: 'STU003', name: 'Mike Johnson' },
      { id: 'STU004', name: 'Sarah Wilson' },
      { id: 'STU005', name: 'David Brown' }
    ];

    const randomStudent = demoStudents[Math.floor(Math.random() * demoStudents.length)];
    
    // Check if student already marked attendance
    if (attendanceRecords.some(record => record.studentId === randomStudent.id)) {
      return; // Student already marked
    }

    const newRecord: AttendanceRecord = {
      studentId: randomStudent.id,
      studentName: randomStudent.name,
      timestamp: new Date(),
      status: 'present'
    };

    setAttendanceRecords(prev => [...prev, newRecord]);
  };

  const formatTime = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hrs > 0) {
      return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6">
      {/* Toast Notifications */}
      <div className="fixed top-4 right-4 z-50 space-y-2">
        {toastNotifications.map((toast) => (
          <div
            key={toast.id}
            className={`flex items-center p-4 rounded-lg shadow-lg max-w-sm transform transition-all duration-300 ${
              toast.type === 'success' ? 'bg-green-50 border border-green-200 text-green-800' :
              toast.type === 'error' ? 'bg-red-50 border border-red-200 text-red-800' :
              'bg-blue-50 border border-blue-200 text-blue-800'
            }`}
          >
            {toast.type === 'success' && <CheckCircle className="w-5 h-5 mr-2" />}
            {toast.type === 'error' && <AlertCircle className="w-5 h-5 mr-2" />}
            {toast.type === 'info' && <Clock className="w-5 h-5 mr-2" />}
            <span className="text-sm font-medium">{toast.message}</span>
            <button
              onClick={() => setToastNotifications(prev => prev.filter(t => t.id !== toast.id))}
              className="ml-2 text-gray-400 hover:text-gray-600"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      {/* Session Control Panel */}
      <div className="bg-white rounded-lg shadow-sm border p-6">
        <div className="flex items-center mb-6">
          <Camera className="w-6 h-6 text-indigo-600 mr-2" />
          <h2 className="text-xl font-semibold text-gray-900">Live Attendance Session</h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Session Setup */}
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Subject/Course
              </label>
              <input
                type="text"
                value={currentSubject}
                onChange={(e) => setCurrentSubject(e.target.value)}
                placeholder="Enter subject name"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 text-gray-900 font-medium placeholder-gray-400"
                disabled={isSessionActive}
              />
            </div>

            <div className="flex gap-3">
              {!isSessionActive ? (
                <button
                  onClick={startSession}
                  className="flex items-center px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors"
                >
                  <Play className="w-4 h-4 mr-2" />
                  Start Session
                </button>
              ) : (
                <button
                  onClick={endSession}
                  className="flex items-center px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors"
                >
                  <Square className="w-4 h-4 mr-2" />
                  End Session
                </button>
              )}
              
              {isSessionActive && (
                <button
                  onClick={simulateAttendanceMarking}
                  className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
                >
                  <CheckCircle className="w-4 h-4 mr-2" />
                  Demo Mark Attendance
                </button>
              )}
            </div>

            {/* Session Status */}
            {isSessionActive && (
              <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center text-green-800">
                    <div className="w-2 h-2 bg-green-400 rounded-full mr-2 animate-pulse"></div>
                    <span className="font-medium">Session Active</span>
                  </div>
                  <div className="flex items-center text-green-700">
                    <Clock className="w-4 h-4 mr-1" />
                    <span className="font-mono">{formatTime(sessionDuration)}</span>
                  </div>
                </div>
                <p className="text-green-700 text-sm mt-1">
                  Subject: {currentSubject} • Students Present: {attendanceRecords.length}
                </p>
              </div>
            )}
          </div>

          {/* Enhanced Face Recognition Window */}
          <div className="space-y-4">
            <div className="bg-gray-100 rounded-lg overflow-hidden relative" style={{ height: '360px' }}>
              {stream ? (
                <>
                  <video
                    ref={videoRef}
                    className="w-full h-full object-cover"
                    autoPlay
                    muted
                    playsInline
                    onLoadedMetadata={() => {
                      if (recognitionEnabled && !faceRecognitionInterval.current) {
                        faceRecognitionInterval.current = setInterval(detectAndRecognizeFace, 2000);
                      }
                    }}
                  />
                  <canvas
                    ref={canvasRef}
                    className="absolute top-0 left-0 w-full h-full pointer-events-none"
                    style={{ zIndex: 10 }}
                  />
                  {/* Face Detection Indicators */}
                  <div className="absolute top-2 left-2 flex items-center space-x-2">
                    <div className={`w-3 h-3 rounded-full ${
                      faceDetected ? 'bg-green-400 animate-pulse' : 'bg-gray-400'
                    }`}></div>
                    <span className={`text-xs font-medium ${
                      faceDetected ? 'text-green-600' : 'text-gray-500'
                    }`}>
                      {faceDetected ? 'Face Detected' : 'No Face'}
                    </span>
                  </div>
                  {/* Processing Indicator */}
                  {isProcessingFace && (
                    <div className="absolute top-2 right-2">
                      <div className="flex items-center space-x-1 bg-black bg-opacity-50 text-white px-2 py-1 rounded text-xs">
                        <div className="w-2 h-2 bg-blue-400 rounded-full animate-pulse"></div>
                        <span>Processing...</span>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="h-full flex items-center justify-center bg-gray-200">
                  <div className="text-center">
                    <Camera className="w-12 h-12 text-gray-400 mx-auto mb-2" />
                    <p className="text-gray-500 text-sm">Live Camera Feed</p>
                    <p className="text-gray-400 text-xs">
                      {isSessionActive ? 'Waiting for camera access...' : 'Start session to enable camera'}
                    </p>
                  </div>
                </div>
              )}
            </div>
            
            {/* Recognition Status */}
            <div className="flex items-center justify-between text-sm">
              <div className="flex items-center">
                <div className={`w-2 h-2 rounded-full mr-2 ${
                  recognitionEnabled ? 'bg-green-400 animate-pulse' : 'bg-gray-400'
                }`}></div>
                <span className="text-gray-600">
                  Face Recognition: {recognitionEnabled ? 'Active' : 'Inactive'}
                </span>
              </div>
              <button className="text-indigo-600 hover:text-indigo-800">
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Live Attendance List */}
      {isSessionActive && (
        <div className="bg-white rounded-lg shadow-sm border p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center">
              <Users className="w-6 h-6 text-indigo-600 mr-2" />
              <h3 className="text-lg font-semibold text-gray-900">Live Attendance</h3>
            </div>
            <span className="text-sm text-gray-500">
              {attendanceRecords.length} students present
            </span>
          </div>

          {attendanceRecords.length > 0 ? (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {attendanceRecords.map((record, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between p-3 bg-green-50 border border-green-200 rounded-lg"
                >
                  <div className="flex items-center">
                    <CheckCircle className="w-5 h-5 text-green-600 mr-3" />
                    <div>
                      <p className="font-medium text-gray-900">{record.studentName}</p>
                      <p className="text-sm text-gray-500">{record.enrollmentId}</p>
                      {record.markedByFaceRecognition && (
                        <div className="flex items-center mt-1">
                          <Camera className="w-3 h-3 text-blue-500 mr-1" />
                          <span className="text-xs text-blue-600 font-medium">
                            Face Recognition
                            {record.confidenceScore && ` (${record.confidenceScore.toFixed(1)}%)`}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                  <span className="text-sm text-gray-500">
                    {record.timestamp.toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <Users className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">No students have marked attendance yet</p>
              <p className="text-gray-400 text-sm">
                Students can mark their attendance using the face recognition system
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
