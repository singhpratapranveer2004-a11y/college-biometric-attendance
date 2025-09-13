'use client';

import React, { useState, useEffect } from 'react';
import { X, Camera, CheckCircle, AlertCircle, Users, Clock, Loader2 } from 'lucide-react';
import { AttendanceSession } from '@/types';
import { formatTime, formatDateTime } from '@/lib/utils';
import { faceIOService } from '@/lib/faceio';

interface AttendanceSessionProps {
  session: AttendanceSession;
  onClose: () => void;
  onSessionUpdate: () => void;
}

export default function AttendanceSessionComponent({ 
  session, 
  onClose, 
  onSessionUpdate 
}: AttendanceSessionProps) {
  const [isRecognizing, setIsRecognizing] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [recentAttendees, setRecentAttendees] = useState(session.attendees);
  const [faceIOReady, setFaceIOReady] = useState(false);

  useEffect(() => {
    initializeFaceIO();
  }, []);

  const initializeFaceIO = async () => {
    try {
      await faceIOService.initializeFaceIO();
      setFaceIOReady(true);
    } catch (error: any) {
      setError('Failed to initialize face recognition system');
      console.error('FaceIO initialization error:', error);
    }
  };

  const handleFaceRecognition = async () => {
    if (!faceIOReady) {
      setError('Face recognition system is not ready');
      return;
    }

    setIsRecognizing(true);
    setError('');
    setSuccess('');

    try {
      // Authenticate face using FaceIO
      const result = await faceIOService.authenticateFace();
      
      // Send the facial ID to backend for attendance marking
      const response = await fetch('/api/faculty/attendance/mark', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          sessionId: session.id,
          faceToken: result.facialId
        })
      });

      const data = await response.json();

      if (data.success) {
        setSuccess(`✅ ${data.data.student_name} marked present!`);
        // Update the local attendees list
        setRecentAttendees(prev => [
          {
            student_id: data.data.student_id,
            student_name: data.data.student_name,
            marked_at: new Date()
          },
          ...prev
        ]);
        // Refresh the session data
        onSessionUpdate();
        
        // Clear success message after 3 seconds
        setTimeout(() => setSuccess(''), 3000);
      } else {
        setError(data.error || 'Failed to mark attendance');
      }
    } catch (error: any) {
      setError(error.message || 'Face recognition failed. Please try again.');
      console.error('Face recognition error:', error);
    } finally {
      setIsRecognizing(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b">
          <div className="flex items-center space-x-3">
            <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
            <h2 className="text-xl font-semibold text-gray-900">Active Attendance Session</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Session Info */}
        <div className="p-6 border-b bg-gray-50">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="text-center">
              <Clock className="w-6 h-6 text-indigo-600 mx-auto mb-2" />
              <p className="text-sm text-gray-600">Started</p>
              <p className="font-medium">{formatTime(session.start_time)}</p>
            </div>
            <div className="text-center">
              <Users className="w-6 h-6 text-green-600 mx-auto mb-2" />
              <p className="text-sm text-gray-600">Students Present</p>
              <p className="font-medium text-green-600">{recentAttendees.length}</p>
            </div>
            <div className="text-center">
              <Camera className="w-6 h-6 text-blue-600 mx-auto mb-2" />
              <p className="text-sm text-gray-600">Session ID</p>
              <p className="font-medium text-xs">{session.id.split('_')[1]}</p>
            </div>
          </div>
        </div>

        {/* Face Recognition Section */}
        <div className="p-6">
          <div className="text-center mb-6">
            <Camera className="w-16 h-16 text-indigo-600 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              Student Face Recognition
            </h3>
            <p className="text-gray-600 mb-4">
              Students can scan their face to mark attendance for this session.
            </p>

            {/* Status Messages */}
            {error && (
              <div className="mb-4 bg-red-50 border border-red-200 rounded-md p-4">
                <div className="flex items-center">
                  <AlertCircle className="w-5 h-5 text-red-600 mr-2" />
                  <span className="text-red-800 text-sm">{error}</span>
                </div>
              </div>
            )}

            {success && (
              <div className="mb-4 bg-green-50 border border-green-200 rounded-md p-4">
                <div className="flex items-center">
                  <CheckCircle className="w-5 h-5 text-green-600 mr-2" />
                  <span className="text-green-800 text-sm">{success}</span>
                </div>
              </div>
            )}

            {!faceIOReady && (
              <div className="mb-4 bg-blue-50 border border-blue-200 rounded-md p-4">
                <div className="flex items-center">
                  <Loader2 className="w-5 h-5 text-blue-600 mr-2 animate-spin" />
                  <span className="text-blue-800 text-sm">Initializing face recognition...</span>
                </div>
              </div>
            )}

            {/* Face Recognition Button */}
            <button
              onClick={handleFaceRecognition}
              disabled={isRecognizing || !faceIOReady}
              className="bg-indigo-600 text-white px-8 py-3 rounded-lg font-medium hover:bg-indigo-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center space-x-2 mx-auto"
            >
              {isRecognizing ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>Recognizing Face...</span>
                </>
              ) : (
                <>
                  <Camera className="w-5 h-5" />
                  <span>Scan Face to Mark Present</span>
                </>
              )}
            </button>

            <p className="text-xs text-gray-500 mt-2">
              Make sure you have good lighting and look directly at the camera
            </p>
          </div>
        </div>

        {/* Recent Attendees */}
        <div className="border-t">
          <div className="px-6 py-4 bg-gray-50">
            <h4 className="text-sm font-medium text-gray-900">Recent Attendees</h4>
          </div>
          <div className="max-h-60 overflow-y-auto">
            {recentAttendees.length > 0 ? (
              <div className="divide-y divide-gray-200">
                {recentAttendees.slice(0, 10).map((attendee, index) => (
                  <div key={index} className="px-6 py-3 flex items-center justify-between hover:bg-gray-50">
                    <div className="flex items-center space-x-3">
                      <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                        <CheckCircle className="w-4 h-4 text-green-600" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900">{attendee.student_name}</p>
                        <p className="text-xs text-gray-500">ID: {attendee.student_id}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-gray-500">
                        {formatDateTime(attendee.marked_at)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center">
                <Users className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500">No students have marked attendance yet</p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-gray-50 border-t flex justify-between items-center">
          <div className="text-sm text-gray-600">
            Session started at {formatTime(session.start_time)} by {session.faculty_name}
          </div>
          <button
            onClick={onClose}
            className="bg-gray-600 text-white px-4 py-2 rounded-md hover:bg-gray-700 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
