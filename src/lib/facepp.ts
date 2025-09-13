import { FaceIOResult } from '@/types';
import { 
  ErrorFactory, 
  FaceRecognitionError, 
  RetryManager, 
  handleFaceRecognitionError,
  ErrorCategory,
  ErrorSeverity
} from './errorHandling';
import {
  faceRecognitionCache,
  performanceMonitor,
  batchProcessor,
  ImageOptimizer
} from './faceRecognitionOptimizations';
import {
  faceTokenSecurity,
  authRateLimiter,
  AntiSpoofingDetector,
  ConfidenceValidator,
  DeviceFingerprinter
} from './faceRecognitionSecurity';

export interface FacePPDetectResult {
  face_token: string;
  face_rectangle: {
    top: number;
    left: number;
    width: number;
    height: number;
  };
  attributes?: {
    age: { value: number };
    gender: { value: string };
    emotion: { [key: string]: number };
    quality?: {
      blur: { value: number; threshold: number };
      illumination: { value: number; threshold: number };
      occlusion: {
        mouth_occluded: number;
        left_eye_occluded: number;
        right_eye_occluded: number;
      };
    };
  };
  landmark?: any;
}

export interface FacePPCompareResult {
  confidence: number;
  thresholds: {
    '1e-3': number;
    '1e-4': number;
    '1e-5': number;
  };
}

export interface FacePPSearchResult {
  results: Array<{
    face_token: string;
    user_id: string;
    confidence: number;
  }>;
}

export class FacePPService {
  private readonly apiKey: string;
  private readonly apiSecret: string;
  private readonly baseUrl = 'https://api-us.faceplusplus.com/facepp/v3';

  constructor() {
    this.apiKey = process.env.NEXT_PUBLIC_FACEPP_API_KEY || '';
    this.apiSecret = process.env.FACEPP_API_SECRET || '';
    
    if (!this.apiKey || !this.apiSecret) {
      console.warn('Face++ API credentials not found. Face recognition will use demo mode.');
    }
  }

  // Check if Face++ is properly configured
  isConfigured(): boolean {
    return !!(this.apiKey && this.apiSecret);
  }

  // Detect faces in an image - supports both File objects and base64 strings
  async detectFace(image: File | string): Promise<FacePPDetectResult[]> {
    return performanceMonitor.measureOperation('face_detection', async () => {
      // Check cache first for File objects
      if (image instanceof File) {
        const cachedResult = await faceRecognitionCache.getCachedDetectionResult(image);
        if (cachedResult) {
          return cachedResult;
        }
      }

      if (!this.isConfigured()) {
        // Demo mode - return simulated result with realistic delay
        await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 500));
        const demoResult = [{
          face_token: 'demo_face_token_' + Math.random().toString(36).substr(2, 9),
          face_rectangle: { top: 100, left: 100, width: 200, height: 200 },
          attributes: {
            age: { value: 20 + Math.floor(Math.random() * 10) },
            gender: { value: Math.random() > 0.5 ? 'Male' : 'Female' },
            emotion: { 
              happiness: 70 + Math.random() * 25, 
              neutral: Math.random() * 15, 
              surprise: Math.random() * 10 
            }
          }
        }];
        
        // Cache demo result too
        if (image instanceof File) {
          await faceRecognitionCache.cacheDetectionResult(image, demoResult);
        }
        
        return demoResult;
      }

    const formData = new FormData();
    formData.append('api_key', this.apiKey);
    formData.append('api_secret', this.apiSecret);
    
    // Handle both File objects and base64 strings
    if (image instanceof File) {
      formData.append('image_file', image);
    } else {
      formData.append('image_base64', image);
    }
    
    formData.append('return_attributes', 'age,gender,emotion,quality');
    formData.append('return_landmark', '1');

    const maxRetries = 3;
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 15000); // 15 second timeout

        const response = await fetch(`${this.baseUrl}/detect`, {
          method: 'POST',
          body: formData,
          signal: controller.signal
        });

        clearTimeout(timeoutId);

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        const result = await response.json();

        if (result.error_message) {
          const errorCode = result.error_message;
          
          // Handle specific Face++ error codes
          switch (errorCode) {
            case 'INVALID_IMAGE_FORMAT':
              throw new Error('Invalid image format. Please use JPG, PNG, or WebP.');
            case 'IMAGE_FILE_TOO_LARGE':
              throw new Error('Image file is too large. Please use an image smaller than 2MB.');
            case 'NO_FACE_DETECTED':
              throw new Error('No face detected in the image. Please ensure your face is clearly visible.');
            case 'INSUFFICIENT_QUALITY':
              throw new Error('Image quality is too low. Please take a clearer photo.');
            default:
              throw new Error(`Face++ API Error: ${errorCode}`);
          }
        }

        // Validate response structure
        if (!result.faces || !Array.isArray(result.faces)) {
          throw new Error('Invalid response format from Face++ API');
        }

        const faces = result.faces;
        
        // Cache successful results
        if (image instanceof File && faces) {
          await faceRecognitionCache.cacheDetectionResult(image, faces);
        }
        
        return faces;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error('Unknown error');
        
        // Handle network errors specifically
        if (lastError.name === 'AbortError') {
          throw ErrorFactory.networkError(lastError, { timeout: true, attempt });
        }
        
        // Handle HTTP errors
        if (lastError.message.includes('HTTP')) {
          throw ErrorFactory.apiError(lastError, `${this.baseUrl}/detect`, { attempt });
        }
        
        if (attempt < maxRetries) {
          // Wait before retry with exponential backoff
          await new Promise(resolve => setTimeout(resolve, Math.pow(2, attempt) * 1000));
        }
      }
    }

    // Final error after all retries failed
    if (lastError) {
      throw ErrorFactory.apiError(lastError, `${this.baseUrl}/detect`, { 
        maxAttempts: maxRetries,
        finalAttempt: true 
      });
    }
    
    throw new FaceRecognitionError({
      category: ErrorCategory.API,
      severity: ErrorSeverity.HIGH,
      retryable: false,
      userMessage: 'Face detection failed after multiple attempts. Please try again later.',
      technicalMessage: 'Unknown error in face detection'
    });
    }, { imageSize: image instanceof File ? image.size : 0, cacheHit: false });
  }

  // Search for a face in a faceset
  async searchFace(faceToken: string, facesetToken: string = 'students'): Promise<FacePPSearchResult> {
    if (!this.isConfigured()) {
      // Demo mode - return simulated search result
      await new Promise(resolve => setTimeout(resolve, 800));
      
      // Simulate finding a student sometimes
      const shouldFind = Math.random() > 0.3; // 70% chance of finding a match
      
      if (shouldFind) {
        return {
          results: [{
            face_token: faceToken,
            user_id: 'DEMO123456', // Demo enrollment ID
            confidence: 85.5 + Math.random() * 10 // Random confidence between 85-95
          }]
        };
      } else {
        return { results: [] };
      }
    }

    const formData = new FormData();
    formData.append('api_key', this.apiKey);
    formData.append('api_secret', this.apiSecret);
    formData.append('face_token', faceToken);
    formData.append('faceset_token', facesetToken);

    try {
      const response = await fetch(`${this.baseUrl}/search`, {
        method: 'POST',
        body: formData
      });

      const result = await response.json();

      if (result.error_message) {
        throw new Error(`Face++ API Error: ${result.error_message}`);
      }

      return {
        results: result.results || []
      };
    } catch (error) {
      const originalError = error instanceof Error ? error : new Error('Unknown error');
      throw ErrorFactory.apiError(originalError, `${this.baseUrl}/search`);
    }
  }

  // Compare two faces
  async compareFaces(faceToken1: string, faceToken2: string): Promise<FacePPCompareResult> {
    return performanceMonitor.measureOperation('face_comparison', async () => {
      // Check cache first
      const cachedResult = faceRecognitionCache.getCachedComparisonResult(faceToken1, faceToken2);
      if (cachedResult) {
        return cachedResult;
      }

      if (!this.isConfigured()) {
        // Demo mode - return simulated high confidence match
        const demoResult = {
          confidence: 85 + Math.random() * 10, // Random confidence between 85-95
          thresholds: {
            '1e-3': 70.0,
            '1e-4': 80.0,
            '1e-5': 90.0
          }
        };
        
        // Cache demo result
        faceRecognitionCache.cacheComparisonResult(faceToken1, faceToken2, demoResult);
        return demoResult;
      }

    const formData = new FormData();
    formData.append('api_key', this.apiKey);
    formData.append('api_secret', this.apiSecret);
    formData.append('face_token1', faceToken1);
    formData.append('face_token2', faceToken2);

    try {
      const response = await fetch(`${this.baseUrl}/compare`, {
        method: 'POST',
        body: formData
      });

      const result = await response.json();

      if (result.error_message) {
        throw new Error(`Face++ API Error: ${result.error_message}`);
      }

      const comparisonResult = {
        confidence: result.confidence,
        thresholds: result.thresholds
      };
      
      // Cache successful comparison
      faceRecognitionCache.cacheComparisonResult(faceToken1, faceToken2, comparisonResult);
      
      return comparisonResult;
    } catch (error) {
      const originalError = error instanceof Error ? error : new Error('Unknown error');
      throw ErrorFactory.apiError(originalError, `${this.baseUrl}/compare`);
    }
    }, { cacheHit: false });
  }

  // Enroll a new face (detect and store face token)
  async enrollFace(imageFile: File, userId?: string): Promise<FaceIOResult> {
    return performanceMonitor.measureOperation('face_enrollment', async () => {
      try {
        // Validate image file
        this.validateImageFile(imageFile);
      
      // Optimize image if needed
      let processedImage = imageFile;
      if (ImageOptimizer.needsOptimization(imageFile)) {
        processedImage = await ImageOptimizer.optimizeForFaceRecognition(imageFile);
      } else {
        // Still apply basic preprocessing
        processedImage = await this.preprocessImage(imageFile);
      }
      
      const faces = await this.detectFace(processedImage);
      
      if (faces.length === 0) {
        throw new Error('No face detected in the image. Please ensure your face is clearly visible and well-lit.');
      }

      if (faces.length > 1) {
        throw new Error('Multiple faces detected. Please ensure only one person is in the image.');
      }

      const face = faces[0];
      
      // Validate face quality
      this.validateFaceQuality(face);
      
      // Encrypt face token for secure storage if userId provided
      const secureFaceToken = userId 
        ? await faceTokenSecurity.encryptToken(face.face_token, userId)
        : face.face_token;
      
      return {
        facialId: secureFaceToken,
        timestamp: Date.now(),
        details: {
          confidence: 100, // Enrollment always has 100% confidence
          face_rectangle: face.face_rectangle,
          attributes: face.attributes,
          quality_score: face.attributes?.quality ? this.calculateQualityScore(face.attributes.quality) : 85,
          originalToken: face.face_token, // Keep original for comparison during demo mode
          encrypted: !!userId
        }
      };
      } catch (error) {
        console.error('Face enrollment error:', error);
        throw error instanceof Error ? error : new Error('Face enrollment failed');
      }
    }, { imageSize: imageFile.size, cacheHit: false });
  }

  // Authenticate a face by comparing with stored face token
  async authenticateFace(
    imageFile: File, 
    storedFaceToken: string, 
    userId?: string
  ): Promise<FaceIOResult> {
    return performanceMonitor.measureOperation('face_authentication', async () => {
      // Check rate limiting if userId provided
      if (userId && !authRateLimiter.canAttemptAuthentication(userId)) {
        const cooldown = authRateLimiter.getRemainingCooldown(userId);
        const minutes = Math.ceil(cooldown / (60 * 1000));
        
        throw ErrorFactory.authenticationError(
          `Too many failed attempts. Please wait ${minutes} minutes before trying again.`,
          0,
          { userId, rateLimited: true, cooldownMs: cooldown }
        );
      }
      
      let authSuccess = false;
      let confidenceScore = 0;
      
      try {
        // Optimize image for better recognition
        let processedImage = imageFile;
        if (ImageOptimizer.needsOptimization(imageFile)) {
          processedImage = await ImageOptimizer.optimizeForFaceRecognition(imageFile);
        } else {
          processedImage = await this.preprocessImage(imageFile);
        }
        
        const faces = await this.detectFace(processedImage);
      
        if (faces.length === 0) {
          throw ErrorFactory.authenticationError(
            'No face detected. Please look directly at the camera.',
            0,
            { userId, noFaceDetected: true }
          );
        }

        const detectedFace = faces[0];
        
        // Decrypt stored face token if needed
        const actualStoredToken = userId 
          ? await faceTokenSecurity.decryptToken(storedFaceToken, userId)
          : storedFaceToken;
        
        const comparison = await this.compareFaces(detectedFace.face_token, actualStoredToken);
        confidenceScore = comparison.confidence;
        
        // Perform anti-spoofing check
        const antiSpoofingCheck = await AntiSpoofingDetector.detectSpoofing(
          processedImage, 
          detectedFace
        );
        
        // Validate authentication with security checks
        const validation = ConfidenceValidator.validateAuthentication(
          comparison.confidence,
          antiSpoofingCheck,
          userId || ''
        );
        
        if (!validation.valid) {
          throw ErrorFactory.authenticationError(
            validation.reason || 'Authentication failed',
            validation.adjustedScore,
            { 
              userId,
              originalConfidence: comparison.confidence,
              adjustedScore: validation.adjustedScore,
              antiSpoofingPassed: antiSpoofingCheck.passed,
              livenessScore: antiSpoofingCheck.livenessScore
            }
          );
        }
        
        authSuccess = true;
        
        // Device fingerprinting (optional)
        const deviceFingerprint = DeviceFingerprinter.generateFingerprint();
        
        return {
          facialId: storedFaceToken,
          timestamp: Date.now(),
          details: {
            confidence: validation.adjustedScore,
            originalConfidence: comparison.confidence,
            face_rectangle: detectedFace.face_rectangle,
            attributes: detectedFace.attributes,
            antiSpoofing: {
              passed: antiSpoofingCheck.passed,
              livenessScore: antiSpoofingCheck.livenessScore,
              screenDetected: antiSpoofingCheck.screenDetected,
              photoDetected: antiSpoofingCheck.photoDetected
            },
            security: {
              deviceFingerprint,
              isKnownDevice: userId ? DeviceFingerprinter.isKnownDevice(userId, deviceFingerprint) : false
            }
          }
        };
      } catch (error) {
        console.error('Face authentication error:', error);
        throw error;
      } finally {
        // Record authentication attempt for rate limiting
        if (userId) {
          authRateLimiter.recordAttempt({
            timestamp: Date.now(),
            success: authSuccess,
            confidenceScore,
            userId,
            deviceId: DeviceFingerprinter.generateFingerprint()
          });
          
          // Remember device if authentication was successful
          if (authSuccess) {
            DeviceFingerprinter.rememberDevice(
              userId,
              DeviceFingerprinter.generateFingerprint()
            );
          }
        }
      }
    }, { imageSize: imageFile.size, cacheHit: false });
  }

  // Check if browser supports camera
  isSupported(): boolean {
    return !!(
      navigator.mediaDevices &&
      navigator.mediaDevices.getUserMedia &&
      window.File &&
      window.FileReader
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

  // Validate image file format and size
  private validateImageFile(imageFile: File): void {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    const maxSize = 5 * 1024 * 1024; // 5MB
    
    if (!allowedTypes.includes(imageFile.type)) {
      throw ErrorFactory.validationError(
        'Invalid image format. Please use JPG, PNG, or WebP format.',
        'imageType',
        { providedType: imageFile.type, allowedTypes }
      );
    }
    
    if (imageFile.size > maxSize) {
      throw ErrorFactory.validationError(
        'Image file is too large. Please use an image smaller than 5MB.',
        'imageSize',
        { size: imageFile.size, maxSize }
      );
    }
    
    if (imageFile.size < 1024) {
      throw ErrorFactory.validationError(
        'Image file appears to be corrupted or too small.',
        'imageSize',
        { size: imageFile.size, minSize: 1024 }
      );
    }
  }

  // Preprocess image for better face detection
  private async preprocessImage(imageFile: File): Promise<File> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      
        if (!ctx) {
          reject(ErrorFactory.processingError(
            new Error('Canvas context not available'),
            'canvas_creation',
            { canvasSupported: !!document.createElement('canvas').getContext }
          ));
          return;
        }
      
      img.onload = () => {
        const MAX_WIDTH = 1024;
        const MAX_HEIGHT = 1024;
        
        let { width, height } = img;
        
        // Resize if image is too large
        if (width > MAX_WIDTH || height > MAX_HEIGHT) {
          const ratio = Math.min(MAX_WIDTH / width, MAX_HEIGHT / height);
          width = Math.floor(width * ratio);
          height = Math.floor(height * ratio);
        }
        
        canvas.width = width;
        canvas.height = height;
        
        // Apply slight brightness and contrast enhancement
        ctx.filter = 'brightness(1.1) contrast(1.1)';
        ctx.drawImage(img, 0, 0, width, height);
        
        canvas.toBlob(blob => {
          if (blob) {
            const processedFile = new File(
              [blob], 
              imageFile.name || 'processed-face.jpg', 
              { type: 'image/jpeg' }
            );
            resolve(processedFile);
          } else {
            reject(ErrorFactory.processingError(
              new Error('Failed to preprocess image'),
              'image_compression',
              { canvasWidth: canvas.width, canvasHeight: canvas.height }
            ));
          }
        }, 'image/jpeg', 0.85); // Slightly compressed for faster upload
      };
      
      img.onerror = (error) => {
        reject(ErrorFactory.processingError(
          new Error('Failed to load image for preprocessing'),
          'image_loading',
          { imageType: imageFile.type, imageSize: imageFile.size }
        ));
      };
      img.src = URL.createObjectURL(imageFile);
    });
  }

  // Validate face quality and attributes
  private validateFaceQuality(face: FacePPDetectResult): void {
    // Check if face is too small or too large
    const faceSize = face.face_rectangle.width * face.face_rectangle.height;
    const minFaceSize = 50 * 50; // Minimum 50x50 pixels
    const maxFaceSize = 800 * 800; // Maximum 800x800 pixels
    
    if (faceSize < minFaceSize) {
      throw ErrorFactory.validationError(
        'Face is too small in the image. Please move closer to the camera.',
        'faceSize',
        { 
          faceSize, 
          minFaceSize, 
          faceRectangle: face.face_rectangle 
        }
      );
    }
    
    if (faceSize > maxFaceSize) {
      throw ErrorFactory.validationError(
        'Face is too large in the image. Please move back from the camera.',
        'faceSize',
        { 
          faceSize, 
          maxFaceSize, 
          faceRectangle: face.face_rectangle 
        }
      );
    }
    
    // Check face position (should be reasonably centered)
    const imageCenter = { x: 640, y: 480 }; // Updated for higher resolution
    const faceCenter = {
      x: face.face_rectangle.left + face.face_rectangle.width / 2,
      y: face.face_rectangle.top + face.face_rectangle.height / 2
    };
    
    const distanceFromCenter = Math.sqrt(
      Math.pow(faceCenter.x - imageCenter.x / 2, 2) + 
      Math.pow(faceCenter.y - imageCenter.y / 2, 2)
    );
    
    if (distanceFromCenter > 300) {
      throw ErrorFactory.validationError(
        'Please center your face in the camera frame.',
        'facePosition',
        {
          faceCenter,
          imageCenter,
          distanceFromCenter,
          maxDistance: 300
        }
      );
    }

    // Check image quality if available
    if (face.attributes?.quality) {
      const quality = face.attributes.quality;
      
      if (quality.blur && quality.blur.value > 80) {
        throw ErrorFactory.validationError(
          'Image is too blurry. Please take a clearer photo.',
          'imageQuality',
          { blurValue: quality.blur.value, threshold: 80 }
        );
      }
      
      if (quality.illumination && quality.illumination.value < 30) {
        throw ErrorFactory.validationError(
          'Image is too dark. Please ensure good lighting.',
          'imageQuality',
          { illumination: quality.illumination.value, threshold: 30 }
        );
      }
    }
  }

  // Calculate quality score from Face++ quality attributes
  private calculateQualityScore(quality: any): number {
    if (!quality) return 50;
    
    // Face++ returns quality metrics like blur, illumination, etc.
    let score = 100;
    
    if (quality.blur && quality.blur.value > 80) {
      score -= 30; // Penalize blurry images
    }
    
    if (quality.illumination && quality.illumination.value < 30) {
      score -= 20; // Penalize poor lighting
    }
    
    if (quality.occlusion && quality.occlusion.mouth_occluded > 50) {
      score -= 15; // Penalize face occlusion
    }
    
    return Math.max(score, 10); // Minimum score of 10
  }

  // Capture image from camera with enhanced settings
  async captureImage(): Promise<File> {
    return new Promise((resolve, reject) => {
      navigator.mediaDevices.getUserMedia({ 
        video: { 
          width: { ideal: 1280, min: 640 }, 
          height: { ideal: 720, min: 480 },
          facingMode: 'user',
          frameRate: { ideal: 30 }
        } 
      })
      .then(stream => {
        const video = document.createElement('video');
        video.srcObject = stream;
        video.autoplay = true;
        video.muted = true;
        video.playsInline = true;

        video.onloadedmetadata = () => {
          // Wait longer for better video stabilization
          setTimeout(() => {
            const canvas = document.createElement('canvas');
            const width = video.videoWidth || 1280;
            const height = video.videoHeight || 720;
            
            canvas.width = width;
            canvas.height = height;
            
            const context = canvas.getContext('2d')!;
            
            // Apply subtle image enhancement
            context.filter = 'brightness(1.05) contrast(1.05)';
            context.drawImage(video, 0, 0, width, height);
            
            // Stop the stream
            stream.getTracks().forEach(track => track.stop());
            
            canvas.toBlob(blob => {
              if (blob) {
                const file = new File([blob], `face-capture-${Date.now()}.jpg`, { type: 'image/jpeg' });
                resolve(file);
              } else {
                reject(new Error('Failed to capture image from camera'));
              }
            }, 'image/jpeg', 0.9); // Higher quality for face recognition
          }, 1000); // Wait 1 second for better stabilization
        };
        
        video.onerror = (error) => {
          stream.getTracks().forEach(track => track.stop());
          reject(ErrorFactory.cameraError(
            new Error('Camera video loading failed'),
            { videoError: error }
          ));
        };
      })
      .catch(error => {
        console.error('Camera access error:', error);
        
        reject(ErrorFactory.cameraError(error, {
          videoConstraints: {
            width: { ideal: 1280, min: 640 }, 
            height: { ideal: 720, min: 480 }
          }
        }));
      });
    });
  }
}

// Create a singleton instance
export const facePPService = new FacePPService();
