'use client';

import React, { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import {
  Clock,
  MapPin,
  Users,
  AlertCircle,
  CheckCircle2,
  Calendar,
  User,
  Shield,
  Zap,
  RefreshCw,
  Eye
} from 'lucide-react';
import FaceAuthentication from './FaceAuthentication';
import { FaceIOResult } from '@/types';

interface ActiveSession {
  id: string;
  faculty_name: string;
  subject: string;
  start_time: Date;
  attendee_count: number;
  room?: string;
  duration_minutes?: number;
}

interface AttendanceRecord {
  sessionId: string;
  studentId: string;
  studentName: string;
  markedAt: Date;
  confidence?: number;
  faceRecognition: boolean;
  antiSpoofingPassed?: boolean;
}

export default function AttendanceMarking() {
  const { data: session } = useSession();
  const [activeSessions, setActiveSessions] = useState<ActiveSession[]>([]);
  const [selectedSession, setSelectedSession] = useState<ActiveSession | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [studentFaceToken, setStudentFaceToken] = useState('');
  const [attendanceStatus, setAttendanceStatus] = useState<{
    marked: boolean;
    record?: AttendanceRecord;
  }>({ marked: false });
  const [showFaceAuth, setShowFaceAuth] = useState(false);

  useEffect(() => {
    fetchActiveSessions();
    fetchStudentFaceToken();
  }, []);

  const fetchActiveSessions = async () => {
    try {
      setIsLoading(true);
      const response = await fetch('/api/student/active-sessions');
      const data = await response.json();

      if (data.success) {
        setActiveSessions(data.sessions || []);
      } else {
        setError(data.error || 'Failed to fetch active sessions');
      }
    } catch (error) {
      console.error('Error fetching active sessions:', error);
      setError('Network error. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchStudentFaceToken = async () => {
    try {
      const response = await fetch('/api/student/profile');
      const data = await response.json();

      if (data.success && data.student.face_token) {
        setStudentFaceToken(data.student.face_token);
      }
    } catch (error) {
      console.error('Error fetching student profile:', error);
    }
  };

  const checkExistingAttendance = async (sessionId: string) => {
    try {
      const response = await fetch(`/api/student/attendance/check?sessionId=${sessionId}`);
      const data = await response.json();

      if (data.success && data.attendanceRecord) {
        setAttendanceStatus({
          marked: true,
          record: {
            ...data.attendanceRecord,
            markedAt: new Date(data.attendanceRecord.markedAt),
            faceRecognition: data.attendanceRecord.marked_by_face_recognition
          }
        });
        return true;
      }
      return false;
    } catch (error) {
      console.error('Error checking attendance:', error);
      return false;
    }
  };

  const handleSessionSelect = async (session: ActiveSession) => {
    setSelectedSession(session);
    setError('');
    setSuccess('');
    setAttendanceStatus({ marked: false });
    
    // Check if attendance is already marked for this session
    const alreadyMarked = await checkExistingAttendance(session.id);
    
    if (!alreadyMarked && studentFaceToken) {
      setShowFaceAuth(true);
    }
  };

  const handleFaceAuthSuccess = async (result: FaceIOResult) => {
    if (!selectedSession) return;

    try {
      setIsLoading(true);
      
      const response = await fetch('/api/faculty/attendance/mark', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sessionId: selectedSession.id,
          studentEnrollmentId: session?.user?.userId,
          subject: selectedSession.subject,
          markedByFaceRecognition: true,
          confidenceScore: result.details?.confidence || result.details?.originalConfidence,
          faceAuthDetails: {
            antiSpoofingPassed: result.details?.antiSpoofing?.passed,
            livenessScore: result.details?.antiSpoofing?.livenessScore,
            deviceKnown: result.details?.security?.isKnownDevice
          }
        }),
      });

      const data = await response.json();

      if (data.success) {
        const newRecord: AttendanceRecord = {
          sessionId: selectedSession.id,
          studentId: data.data.studentId,
          studentName: data.data.studentName,
          markedAt: new Date(data.data.timestamp),
          confidence: result.details?.confidence,
          faceRecognition: true,
          antiSpoofingPassed: result.details?.antiSpoofing?.passed
        };

        setAttendanceStatus({
          marked: true,
          record: newRecord
        });

        setSuccess(`Attendance marked successfully for ${selectedSession.subject}!`);
        setShowFaceAuth(false);

        // Log analytics
        await logAttendanceAnalytics({
          operation: 'attendance_marking',
          sessionId: selectedSession.id,
          success: true,
          duration: Date.now() - result.timestamp,
          confidenceScore: result.details?.confidence,
          antiSpoofingPassed: result.details?.antiSpoofing?.passed,
          faceRecognition: true
        });

      } else {
        throw new Error(data.error || 'Failed to mark attendance');
      }
    } catch (error: any) {
      console.error('Attendance marking error:', error);
      setError(error.message || 'Failed to mark attendance. Please try again.');
      
      // Log failed attempt
      await logAttendanceAnalytics({
        operation: 'attendance_marking',
        sessionId: selectedSession.id,
        success: false,
        error: error.message,
        faceRecognition: true
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleFaceAuthError = (error: string) => {
    setError(error);
    setShowFaceAuth(false);
  };

  const handleManualAttendance = async () => {
    if (!selectedSession) return;

    try {
      setIsLoading(true);

      const response = await fetch('/api/faculty/attendance/mark', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          sessionId: selectedSession.id,
          studentEnrollmentId: session?.user?.userId,
          subject: selectedSession.subject,
          markedByFaceRecognition: false,
          confidenceScore: null,
          manualReason: 'Face recognition not available'
        }),
      });

      const data = await response.json();

      if (data.success) {
        const newRecord: AttendanceRecord = {
          sessionId: selectedSession.id,
          studentId: data.data.studentId,
          studentName: data.data.studentName,
          markedAt: new Date(data.data.timestamp),
          faceRecognition: false
        };

        setAttendanceStatus({
          marked: true,
          record: newRecord
        });

        setSuccess(`Manual attendance marked for ${selectedSession.subject}!`);
      } else {
        throw new Error(data.error || 'Failed to mark attendance');
      }
    } catch (error: any) {
      console.error('Manual attendance error:', error);
      setError(error.message || 'Failed to mark attendance. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const logAttendanceAnalytics = async (data: any) => {
    try {
      await fetch('/api/monitoring/face-recognition', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...data,
          userId: session?.user?.userId,
          timestamp: Date.now()
        }),
      });
    } catch (error) {
      console.error('Analytics logging failed:', error);
    }
  };

  const formatTimeRemaining = (startTime: Date, durationMinutes: number = 60) => {
    const endTime = new Date(startTime.getTime() + durationMinutes * 60000);
    const now = new Date();
    const remaining = endTime.getTime() - now.getTime();
    
    if (remaining <= 0) return 'Session ended';
    
    const minutes = Math.floor(remaining / 60000);
    const seconds = Math.floor((remaining % 60000) / 1000);
    
    return `${minutes}m ${seconds}s remaining`;
  };

  return (
    <div className="max-w-4xl mx-auto p-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Mark Attendance</h1>
        <p className="text-gray-600">
          Select an active session and verify your identity to mark attendance.
        </p>
      </div>

      {/* Error and Success Messages */}
      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
          <div className="flex items-center">
            <AlertCircle className="w-5 h-5 text-red-500 mr-2" />
            <span className="text-red-700">{error}</span>
          </div>
        </div>
      )}

      {success && (
        <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg">
          <div className="flex items-center">
            <CheckCircle2 className="w-5 h-5 text-green-500 mr-2" />
            <span className="text-green-700">{success}</span>
          </div>
        </div>
      )}

      {/* Active Sessions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-gray-900">Active Sessions</h2>
            <button
              onClick={fetchActiveSessions}
              disabled={isLoading}
              className="flex items-center px-3 py-1 text-sm bg-blue-100 text-blue-700 rounded-md hover:bg-blue-200 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 mr-1 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          {isLoading && !activeSessions.length ? (
            <div className="text-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
              <p className="mt-2 text-gray-600">Loading active sessions...</p>
            </div>
          ) : activeSessions.length === 0 ? (
            <div className="text-center py-8 bg-gray-50 rounded-lg">
              <Calendar className="w-12 h-12 text-gray-400 mx-auto mb-3" />
              <p className="text-gray-600">No active sessions available</p>
              <p className="text-sm text-gray-500 mt-1">
                Sessions will appear here when faculty starts taking attendance
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {activeSessions.map((session) => (
                <div
                  key={session.id}
                  onClick={() => handleSessionSelect(session)}
                  className={`p-4 border rounded-lg cursor-pointer transition-all ${
                    selectedSession?.id === session.id
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-gray-200 hover:border-gray-300 hover:shadow-sm'
                  }`}
                >
                  <div className="flex justify-between items-start mb-2">
                    <h3 className="font-semibold text-gray-900">{session.subject}</h3>
                    <span className="text-sm text-green-600 font-medium">Active</span>
                  </div>
                  
                  <div className="space-y-1 text-sm text-gray-600">
                    <div className="flex items-center">
                      <User className="w-4 h-4 mr-1" />
                      {session.faculty_name}
                    </div>
                    <div className="flex items-center">
                      <Clock className="w-4 h-4 mr-1" />
                      Started {new Date(session.start_time).toLocaleTimeString()}
                    </div>
                    {session.room && (
                      <div className="flex items-center">
                        <MapPin className="w-4 h-4 mr-1" />
                        {session.room}
                      </div>
                    )}
                    <div className="flex items-center">
                      <Users className="w-4 h-4 mr-1" />
                      {session.attendee_count} students marked
                    </div>
                    <div className="text-orange-600 font-medium">
                      <Clock className="w-4 h-4 mr-1 inline" />
                      {formatTimeRemaining(session.start_time, session.duration_minutes)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Attendance Marking Panel */}
        <div>
          {selectedSession ? (
            <div className="space-y-6">
              <div className="bg-white border border-gray-200 rounded-lg p-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">
                  {selectedSession.subject}
                </h3>
                
                {attendanceStatus.marked ? (
                  <div className="text-center py-6">
                    <CheckCircle2 className="w-16 h-16 text-green-500 mx-auto mb-4" />
                    <h4 className="text-lg font-semibold text-green-700 mb-2">
                      Attendance Marked Successfully!
                    </h4>
                    
                    {attendanceStatus.record && (
                      <div className="bg-green-50 p-4 rounded-lg text-sm">
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <span className="font-medium">Time:</span>
                            <div>{attendanceStatus.record.markedAt.toLocaleString()}</div>
                          </div>
                          <div>
                            <span className="font-medium">Method:</span>
                            <div className="flex items-center">
                              {attendanceStatus.record.faceRecognition ? (
                                <>
                                  <Eye className="w-4 h-4 mr-1 text-green-600" />
                                  Face Recognition
                                </>
                              ) : (
                                'Manual'
                              )}
                            </div>
                          </div>
                          {attendanceStatus.record.confidence && (
                            <>
                              <div>
                                <span className="font-medium">Confidence:</span>
                                <div>{attendanceStatus.record.confidence.toFixed(1)}%</div>
                              </div>
                              <div>
                                <span className="font-medium">Security:</span>
                                <div className="flex items-center">
                                  <Shield className={`w-4 h-4 mr-1 ${
                                    attendanceStatus.record.antiSpoofingPassed 
                                      ? 'text-green-600' 
                                      : 'text-orange-600'
                                  }`} />
                                  {attendanceStatus.record.antiSpoofingPassed ? 'Verified' : 'Basic'}
                                </div>
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                ) : showFaceAuth && studentFaceToken ? (
                  <FaceAuthentication
                    storedFaceToken={studentFaceToken}
                    userId={session?.user?.userId}
                    onSuccess={handleFaceAuthSuccess}
                    onError={handleFaceAuthError}
                    showPreview={true}
                    guidanceEnabled={true}
                  />
                ) : (
                  <div className="text-center py-6">
                    <div className="mb-6">
                      <Calendar className="w-16 h-16 text-blue-500 mx-auto mb-4" />
                      <h4 className="text-lg font-semibold text-gray-900 mb-2">
                        Ready to Mark Attendance
                      </h4>
                      <p className="text-gray-600">
                        Use face recognition for secure attendance marking
                      </p>
                    </div>

                    {studentFaceToken ? (
                      <button
                        onClick={() => setShowFaceAuth(true)}
                        disabled={isLoading}
                        className="w-full flex items-center justify-center px-6 py-3 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700 transition-colors disabled:opacity-50"
                      >
                        <Zap className="w-5 h-5 mr-2" />
                        Start Face Recognition
                      </button>
                    ) : (
                      <div className="space-y-3">
                        <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-md">
                          <p className="text-sm text-yellow-800">
                            Face recognition not set up. Using manual attendance.
                          </p>
                        </div>
                        <button
                          onClick={handleManualAttendance}
                          disabled={isLoading}
                          className="w-full flex items-center justify-center px-6 py-3 bg-gray-600 text-white font-medium rounded-md hover:bg-gray-700 transition-colors disabled:opacity-50"
                        >
                          <User className="w-5 h-5 mr-2" />
                          Mark Manual Attendance
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="text-center py-12 bg-gray-50 rounded-lg">
              <Calendar className="w-16 h-16 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600">Select a session to mark attendance</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}