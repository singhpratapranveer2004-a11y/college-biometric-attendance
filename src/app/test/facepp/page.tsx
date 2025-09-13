'use client';

import React, { useState, useEffect } from 'react';
import { Camera, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';

interface FacePPStatus {
  status: string;
  message: string;
  configured: boolean;
  demo_mode: boolean;
  api_key?: string;
}

export default function FacePPTestPage() {
  const [status, setStatus] = useState<FacePPStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [testResult, setTestResult] = useState<any>(null);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    checkFacePPStatus();
  }, []);

  const checkFacePPStatus = async () => {
    try {
      const response = await fetch('/api/test/facepp');
      const data = await response.json();
      setStatus(data);
    } catch (error) {
      setStatus({
        status: 'error',
        message: 'Failed to check Face++ status',
        configured: false,
        demo_mode: true
      });
    } finally {
      setLoading(false);
    }
  };

  const testFaceDetection = async () => {
    setTesting(true);
    setTestResult(null);

    try {
      // Get user camera
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'user' } 
      });
      
      const video = document.createElement('video');
      video.srcObject = stream;
      video.play();

      video.onloadedmetadata = () => {
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        
        const context = canvas.getContext('2d')!;
        context.drawImage(video, 0, 0);
        
        // Stop the stream
        stream.getTracks().forEach(track => track.stop());
        
        canvas.toBlob(async (blob) => {
          if (blob) {
            const formData = new FormData();
            formData.append('image', blob, 'test-face.jpg');

            try {
              const response = await fetch('/api/test/facepp', {
                method: 'POST',
                body: formData
              });

              const result = await response.json();
              setTestResult(result);
            } catch (error) {
              setTestResult({
                status: 'error',
                message: 'Failed to test face detection'
              });
            }
          }
        }, 'image/jpeg', 0.8);
      };
    } catch (error) {
      setTestResult({
        status: 'error',
        message: 'Camera access denied or not available'
      });
    } finally {
      setTesting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4" />
          <p>Checking Face++ API status...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-8">
      <div className="max-w-2xl mx-auto">
        <h1 className="text-3xl font-bold text-gray-900 mb-8">Face++ API Test</h1>
        
        {/* API Status */}
        <div className="bg-white rounded-lg shadow p-6 mb-8">
          <h2 className="text-xl font-semibold mb-4">API Configuration Status</h2>
          
          <div className="flex items-center mb-4">
            {status?.configured ? (
              <CheckCircle className="w-6 h-6 text-green-500 mr-3" />
            ) : (
              <AlertCircle className="w-6 h-6 text-red-500 mr-3" />
            )}
            <span className={`font-medium ${
              status?.configured ? 'text-green-700' : 'text-red-700'
            }`}>
              {status?.message}
            </span>
          </div>

          <div className="bg-gray-50 p-4 rounded-md">
            <pre className="text-sm text-gray-700">
              {JSON.stringify(status, null, 2)}
            </pre>
          </div>
        </div>

        {/* Face Detection Test */}
        {status?.configured && (
          <div className="bg-white rounded-lg shadow p-6 mb-8">
            <h2 className="text-xl font-semibold mb-4">Face Detection Test</h2>
            <p className="text-gray-600 mb-4">
              Test the Face++ API by capturing an image from your camera.
            </p>

            <button
              onClick={testFaceDetection}
              disabled={testing}
              className="flex items-center px-6 py-3 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
            >
              {testing ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin mr-2" />
                  Testing Face Detection...
                </>
              ) : (
                <>
                  <Camera className="w-5 h-5 mr-2" />
                  Test Face Detection
                </>
              )}
            </button>

            {testResult && (
              <div className="mt-4 bg-gray-50 p-4 rounded-md">
                <h3 className="font-medium mb-2">Test Result:</h3>
                <pre className="text-sm text-gray-700 overflow-auto">
                  {JSON.stringify(testResult, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}

        {/* Demo Mode Notice */}
        {status?.demo_mode && (
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6">
            <div className="flex items-start">
              <AlertCircle className="w-6 h-6 text-yellow-600 mr-3 flex-shrink-0 mt-0.5" />
              <div>
                <h3 className="text-lg font-semibold text-yellow-800 mb-2">
                  Demo Mode Active
                </h3>
                <p className="text-yellow-700 mb-4">
                  Face++ API is not configured. The application will use simulated face recognition.
                </p>
                <div className="bg-yellow-100 p-3 rounded-md">
                  <p className="text-sm text-yellow-800">
                    <strong>Your Face++ Credentials:</strong><br/>
                    API Key: {process.env.NEXT_PUBLIC_FACEPP_API_KEY || 'Not set'}<br/>
                    API Secret: {process.env.FACEPP_API_SECRET ? '[Set]' : 'Not set'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Navigation */}
        <div className="mt-8 text-center">
          <a 
            href="/"
            className="inline-block px-6 py-3 bg-gray-600 text-white font-medium rounded-md hover:bg-gray-700 transition-colors"
          >
            Back to Home
          </a>
        </div>
      </div>
    </div>
  );
}
