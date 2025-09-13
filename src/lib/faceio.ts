import { FaceIOResult } from '@/types';

// FaceIO class definition (since it's loaded via script tag)
declare global {
  interface Window {
    faceIO: any;
  }
}

export class FaceIOService {
  private faceIO: any = null;
  private readonly appId: string;

  constructor() {
    this.appId = process.env.NEXT_PUBLIC_FACEIO_APP_ID || '';
    if (!this.appId) {
      console.warn('FaceIO App ID not found. Face recognition features will use demo mode.');
    }
  }

  // Initialize FaceIO
  async initializeFaceIO(): Promise<void> {
    return new Promise((resolve, reject) => {
      if (this.faceIO) {
        resolve();
        return;
      }

      // If no App ID, use demo mode
      if (!this.appId) {
        this.faceIO = 'demo';
        resolve();
        return;
      }

      // Check if FaceIO script is already loaded
      if (window.faceIO) {
        try {
          this.faceIO = new window.faceIO(this.appId);
          resolve();
        } catch (error) {
          reject(error);
        }
        return;
      }

      // Load FaceIO script dynamically
      const script = document.createElement('script');
      script.src = 'https://cdn.faceio.net/fio.js';
      script.async = true;
      
      script.onload = () => {
        try {
          this.faceIO = new window.faceIO(this.appId);
          resolve();
        } catch (error) {
          reject(error);
        }
      };

      script.onerror = () => {
        reject(new Error('Failed to load FaceIO script'));
      };

      document.head.appendChild(script);
    });
  }

  // Enroll a new face
  async enrollFace(): Promise<FaceIOResult> {
    if (!this.faceIO) {
      throw new Error('FaceIO not initialized. Call initializeFaceIO() first.');
    }

    // Demo mode
    if (this.faceIO === 'demo') {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            facialId: 'demo_face_' + Math.random().toString(36).substr(2, 9),
            timestamp: Date.now(),
            details: 'Demo mode - face enrollment simulated'
          });
        }, 2000); // Simulate 2 second enrollment process
      });
    }

    try {
      const userData = await this.faceIO.enroll({
        locale: 'auto',
        payload: {
          timestamp: Date.now(),
          enrolledBy: 'biometric-attendance-system'
        }
      });

      return {
        facialId: userData.facialId,
        timestamp: userData.timestamp,
        details: userData.details
      };
    } catch (error: any) {
      this.handleFaceIOError(error);
      throw error;
    }
  }

  // Authenticate a face
  async authenticateFace(): Promise<FaceIOResult> {
    if (!this.faceIO) {
      throw new Error('FaceIO not initialized. Call initializeFaceIO() first.');
    }

    // Demo mode
    if (this.faceIO === 'demo') {
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({
            facialId: 'demo_face_authenticated',
            timestamp: Date.now(),
            details: 'Demo mode - face authentication simulated'
          });
        }, 1500); // Simulate 1.5 second authentication process
      });
    }

    try {
      const userData = await this.faceIO.authenticate({
        locale: 'auto'
      });

      return {
        facialId: userData.facialId,
        timestamp: userData.timestamp,
        details: userData.details
      };
    } catch (error: any) {
      this.handleFaceIOError(error);
      throw error;
    }
  }

  // Delete enrolled face
  async deleteFace(facialId: string): Promise<boolean> {
    if (!this.faceIO) {
      throw new Error('FaceIO not initialized. Call initializeFaceIO() first.');
    }

    try {
      await this.faceIO.delete(facialId);
      return true;
    } catch (error: any) {
      this.handleFaceIOError(error);
      throw error;
    }
  }

  // Handle FaceIO specific errors
  private handleFaceIOError(error: any): void {
    const errorCode = error.code || error.errCode;
    
    switch (errorCode) {
      case 4001:
        throw new Error('User cancelled the face enrollment/authentication');
      case 4002:
        throw new Error('No face detected. Please look directly at the camera');
      case 4003:
        throw new Error('Unrecognized face. Please try again or register first');
      case 4004:
        throw new Error('User is not enrolled. Please register your face first');
      case 4005:
        throw new Error('Face already enrolled');
      case 4006:
        throw new Error('Face photo is of poor quality. Please try again with better lighting');
      case 4007:
        throw new Error('Device camera is not supported or not available');
      case 4008:
        throw new Error('Device is not compatible with FaceIO');
      case 4009:
        throw new Error('Application quota exceeded. Please try again later');
      default:
        throw new Error(error.message || 'An unexpected error occurred during face processing');
    }
  }

  // Check if FaceIO is supported
  isSupported(): boolean {
    // Check for required features
    return !!(
      navigator.mediaDevices &&
      navigator.mediaDevices.getUserMedia &&
      window.WebAssembly
    );
  }

  // Get camera permissions status
  async getCameraPermission(): Promise<PermissionState> {
    try {
      const result = await navigator.permissions.query({ name: 'camera' as PermissionName });
      return result.state;
    } catch (error) {
      return 'prompt';
    }
  }
}

// Create a singleton instance
export const faceIOService = new FaceIOService();
