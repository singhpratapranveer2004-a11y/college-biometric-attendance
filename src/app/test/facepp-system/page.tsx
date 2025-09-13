'use client';

import React, { useState, useRef } from 'react';
import { Camera, TestTube, CheckCircle, XCircle, Loader2, Zap } from 'lucide-react';
import { facePPService } from '@/lib/facepp';

export default function FacePPSystemTest() {
  const [isLoading, setIsLoading] = useState(false);
  const [testResults, setTestResults] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onload = (e) => {
        setImagePreview(e.target?.result as string);
      };
      reader.readAsDataURL(file);
      setTestResults(null);
      setError(null);
    }
  };

  const runFaceDetectionTest = async () => {
    if (!imageFile) {
      setError('Please select an image first');
      return;
    }

    setIsLoading(true);
    setError(null);
    
    try {
      console.log('Testing Face++ configuration...');
      const isConfigured = facePPService.isConfigured();
      console.log('Face++ configured:', isConfigured);

      console.log('Testing face detection...');
      const faces = await facePPService.detectFace(imageFile);
      console.log('Detected faces:', faces);

      const results = {
        configured: isConfigured,
        facesDetected: faces.length,
        faces: faces.map((face, index) => ({
          id: index + 1,
          faceToken: face.face_token.substring(0, 20) + '...',
          rectangle: face.face_rectangle,
          attributes: face.attributes ? {
            age: face.attributes.age?.value,
            gender: face.attributes.gender?.value,
            emotions: face.attributes.emotion
          } : null
        })),
        timestamp: new Date().toISOString(),
        imageSize: imageFile.size,
        imageType: imageFile.type
      };

      setTestResults(results);
      
    } catch (error: any) {
      console.error('Face++ test error:', error);
      setError(error.message || 'Face detection test failed');
    } finally {
      setIsLoading(false);
    }
  };

  const runEnrollmentTest = async () => {
    if (!imageFile) {
      setError('Please select an image first');
      return;
    }

    setIsLoading(true);
    setError(null);
    
    try {
      console.log('Testing face enrollment...');
      const result = await facePPService.enrollFace(imageFile, 'test-user-123');
      console.log('Enrollment result:', result);

      const enrollmentResults = {
        ...testResults,
        enrollment: {
          success: true,
          facialId: result.facialId.substring(0, 30) + '...',
          confidence: result.details?.confidence,
          qualityScore: result.details?.quality_score,
          encrypted: result.details?.encrypted,
          timestamp: result.timestamp
        }
      };

      setTestResults(enrollmentResults);
      
    } catch (error: any) {
      console.error('Face++ enrollment test error:', error);
      setError(error.message || 'Face enrollment test failed');
    } finally {
      setIsLoading(false);
    }
  };

  const runSystemCheck = async () => {
    setIsLoading(true);
    setError(null);
    
    try {
      // Test API connectivity
      const response = await fetch('/api/test/facepp', {
        method: 'GET'
      });
      
      const apiStatus = await response.json();
      
      // Test browser support
      const browserSupport = {
        cameraSupported: facePPService.isSupported(),
        mediaDevices: !!navigator.mediaDevices,
        getUserMedia: !!navigator.mediaDevices?.getUserMedia,
        webRTC: typeof RTCPeerConnection !== 'undefined',
        canvas: !!document.createElement('canvas').getContext,
        fileAPI: typeof FileReader !== 'undefined'
      };

      const systemResults = {
        api: apiStatus,
        browser: browserSupport,
        timestamp: new Date().toISOString()
      };

      setTestResults(systemResults);
      
    } catch (error: any) {
      console.error('System check error:', error);
      setError(error.message || 'System check failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="max-w-4xl mx-auto px-4">
        <div className="bg-white rounded-lg shadow-md p-8">
          <div className="flex items-center mb-8">
            <TestTube className="w-8 h-8 text-blue-600 mr-3" />
            <h1 className="text-2xl font-bold text-gray-900">Face++ System Test</h1>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            {/* Left Column - Controls */}
            <div className="space-y-6">
              <div>
                <h2 className="text-lg font-semibold text-gray-900 mb-4">Test Controls</h2>
                
                {/* Image Upload */}
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Upload Test Image
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                {/* Image Preview */}
                {imagePreview && (
                  <div className="mb-4">
                    <img
                      src={imagePreview}
                      alt="Test image"
                      className="w-full h-48 object-cover rounded-lg border border-gray-300"
                    />
                  </div>
                )}

                {/* Test Buttons */}
                <div className="space-y-3">
                  <button
                    onClick={runSystemCheck}
                    disabled={isLoading}
                    className="w-full flex items-center justify-center px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-gray-400 transition-colors"
                  >
                    {isLoading ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Zap className="w-4 h-4 mr-2" />
                    )}
                    Run System Check
                  </button>

                  <button
                    onClick={runFaceDetectionTest}
                    disabled={isLoading || !imageFile}
                    className="w-full flex items-center justify-center px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:bg-gray-400 transition-colors"
                  >
                    {isLoading ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Camera className="w-4 h-4 mr-2" />
                    )}
                    Test Face Detection
                  </button>

                  <button
                    onClick={runEnrollmentTest}
                    disabled={isLoading || !imageFile}
                    className="w-full flex items-center justify-center px-4 py-2 bg-purple-600 text-white rounded-md hover:bg-purple-700 disabled:bg-gray-400 transition-colors"
                  >
                    {isLoading ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <CheckCircle className="w-4 h-4 mr-2" />
                    )}
                    Test Face Enrollment
                  </button>
                </div>
              </div>
            </div>

            {/* Right Column - Results */}
            <div>
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Test Results</h2>
              
              {error && (
                <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-md">
                  <div className="flex items-center">
                    <XCircle className="w-5 h-5 text-red-600 mr-2" />
                    <p className="text-sm text-red-800">{error}</p>
                  </div>
                </div>
              )}

              {testResults && (
                <div className="space-y-4">
                  <div className="bg-gray-50 rounded-lg p-4">
                    <pre className="text-xs text-gray-600 whitespace-pre-wrap overflow-auto max-h-96">
                      {JSON.stringify(testResults, null, 2)}
                    </pre>
                  </div>

                  {testResults.facesDetected !== undefined && (
                    <div className="flex items-center p-3 bg-green-50 border border-green-200 rounded-md">
                      <CheckCircle className="w-5 h-5 text-green-600 mr-2" />
                      <p className="text-sm text-green-800">
                        Detected {testResults.facesDetected} face(s) successfully
                      </p>
                    </div>
                  )}

                  {testResults.enrollment?.success && (
                    <div className="flex items-center p-3 bg-blue-50 border border-blue-200 rounded-md">
                      <CheckCircle className="w-5 h-5 text-blue-600 mr-2" />
                      <p className="text-sm text-blue-800">
                        Face enrollment successful with {testResults.enrollment.confidence}% confidence
                      </p>
                    </div>
                  )}

                  {testResults.api?.configured && (
                    <div className="flex items-center p-3 bg-green-50 border border-green-200 rounded-md">
                      <CheckCircle className="w-5 h-5 text-green-600 mr-2" />
                      <p className="text-sm text-green-800">
                        Face++ API is properly configured and accessible
                      </p>
                    </div>
                  )}
                </div>
              )}

              {!testResults && !error && (
                <div className="text-center py-8 text-gray-500">
                  <TestTube className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                  <p>Run a test to see results here</p>
                </div>
              )}
            </div>
          </div>

          {/* Instructions */}
          <div className="mt-8 p-4 bg-blue-50 border border-blue-200 rounded-lg">
            <h3 className="font-semibold text-blue-900 mb-2">Testing Instructions:</h3>
            <ul className="text-sm text-blue-800 space-y-1">
              <li>1. <strong>System Check:</strong> Verifies API connectivity and browser support</li>
              <li>2. <strong>Face Detection:</strong> Upload an image with a clear face to test detection</li>
              <li>3. <strong>Face Enrollment:</strong> Tests the complete face registration process</li>
              <li>4. Use a well-lit photo with a single, clearly visible face for best results</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}