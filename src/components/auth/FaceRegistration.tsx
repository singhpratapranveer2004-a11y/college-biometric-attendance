'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Camera, UserCheck, AlertCircle, Loader2, Play, Square } from 'lucide-react';
import { facePPService } from '@/lib/facepp';
import { FaceIOResult } from '@/types';

interface FaceRegistrationProps {
  onSuccess: (faceToken: string) => void;
  onError: (error: string) => void;
  isRequired?: boolean;
}

export default function FaceRegistration({ 
  onSuccess, 
  onError, 
  isRequired = false 
}: FaceRegistrationProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);
  const [isSupported, setIsSupported] = useState(false);
  const [cameraPermission, setCameraPermission] = useState<PermissionState>('prompt');
  const [isRegistered, setIsRegistered] = useState(false);
  const [faceToken, setFaceToken] = useState<string>('');
  const [showCamera, setShowCamera] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    initializeFaceRecognition();
    return () => {
      // Cleanup stream when component unmounts
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  const initializeFaceRecognition = async () => {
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
      setShowCamera(true);
      
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        videoRef.current.play();
      }
    } catch (error) {
      onError('Failed to access camera. Please allow camera permissions.');
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    setShowCamera(false);
  };

  const captureAndEnroll = async () => {
    if (!videoRef.current || !stream) {
      onError('Camera not ready. Please try again.');
      return;
    }

    setIsLoading(true);

    try {
      // Create canvas to capture image
      const canvas = document.createElement('canvas');
      const video = videoRef.current;
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
      
      const context = canvas.getContext('2d')!;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      
      // Convert to blob and then to File
      const blob = await new Promise<Blob>((resolve) => {
        canvas.toBlob((blob) => resolve(blob!), 'image/jpeg', 0.8);
      });
      
      const imageFile = new File([blob], 'face-capture.jpg', { type: 'image/jpeg' });
      
      // Stop camera before processing
      stopCamera();
      
      // Enroll the face using Face++
      const result: FaceIOResult = await facePPService.enrollFace(imageFile);
      
      setFaceToken(result.facialId);
      setIsRegistered(true);
      onSuccess(result.facialId);
      
    } catch (error: any) {
      console.error('Face enrollment error:', error);
      onError(error.message || 'Failed to register face. Please try again.');
      stopCamera();
    } finally {
      setIsLoading(false);
    }
  };

  const handleRetryEnrollment = async () => {
    setIsRegistered(false);
    setFaceToken('');
    await startCamera();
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

  if (isRegistered && faceToken) {
    return (
      <div className="flex flex-col items-center p-6 bg-green-50 border border-green-200 rounded-lg">
        <UserCheck className="w-12 h-12 text-green-600 mb-3" />
        <p className="text-lg font-semibold text-green-800 mb-2">Face Registered Successfully!</p>
        <p className="text-sm text-green-700 text-center mb-4">
          Your face has been enrolled for biometric attendance.
        </p>
        <button
          onClick={handleRetryEnrollment}
          className="px-4 py-2 bg-green-600 text-white text-sm rounded-md hover:bg-green-700 transition-colors"
          disabled={isLoading}
        >
          Re-register Face
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center p-6 border border-gray-200 rounded-lg max-w-md mx-auto">
      <Camera className="w-12 h-12 text-gray-600 mb-4" />
      <h3 className="text-lg font-semibold text-gray-900 mb-2">
        Face Registration {isRequired && <span className="text-red-500">*</span>}
      </h3>
      <p className="text-sm text-gray-600 text-center mb-6">
        Register your face for biometric attendance marking. This helps ensure secure and accurate attendance tracking.
      </p>

      {cameraPermission === 'denied' && (
        <div className="mb-4 p-3 bg-yellow-50 border border-yellow-200 rounded-md w-full">
          <p className="text-sm text-yellow-800 text-center">
            Camera permission is required for face registration. Please enable camera access in your browser settings.
          </p>
        </div>
      )}

      {/* Camera Preview */}
      {showCamera && (
        <div className="mb-4 w-full max-w-sm">
          <video
            ref={videoRef}
            className="w-full h-auto rounded-lg border-2 border-blue-300"
            autoPlay
            muted
            playsInline
          />
          <div className="mt-3 flex gap-2 justify-center">
            <button
              onClick={captureAndEnroll}
              disabled={isLoading}
              className="flex items-center px-4 py-2 bg-green-600 text-white font-medium rounded-md hover:bg-green-700 transition-colors disabled:bg-gray-400"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  Processing...
                </>
              ) : (
                <>
                  <Camera className="w-4 h-4 mr-2" />
                  Capture Face
                </>
              )}
            </button>
            <button
              onClick={stopCamera}
              disabled={isLoading}
              className="flex items-center px-4 py-2 bg-gray-600 text-white font-medium rounded-md hover:bg-gray-700 transition-colors"
            >
              <Square className="w-4 h-4 mr-2" />
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Start Camera Button */}
      {!showCamera && !isRegistered && (
        <button
          onClick={startCamera}
          disabled={isLoading || cameraPermission === 'denied'}
          className="flex items-center px-6 py-3 bg-blue-600 text-white font-medium rounded-md hover:bg-blue-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
        >
          <Play className="w-5 h-5 mr-2" />
          Start Camera
        </button>
      )}

      {!isRequired && !showCamera && (
        <button
          onClick={() => onSuccess('')}
          className="mt-3 text-sm text-gray-500 hover:text-gray-700 underline"
        >
          Skip face registration (not recommended)
        </button>
      )}
    </div>
  );
}
