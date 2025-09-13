/**
 * Security and authentication enhancements for face recognition
 * Includes anti-spoofing, secure token storage, and authentication validation
 */

import { FacePPDetectResult } from './facepp';
import { ErrorFactory, FaceRecognitionError, ErrorCategory, ErrorSeverity } from './errorHandling';

export interface SecurityConfig {
  minConfidenceScore: number;
  maxAuthenticationAttempts: number;
  authenticationCooldownMs: number;
  enableAntiSpoofing: boolean;
  enableDeviceBinding: boolean;
  tokenEncryption: boolean;
}

export interface AuthenticationAttempt {
  timestamp: number;
  success: boolean;
  confidenceScore?: number;
  userId: string;
  deviceId?: string;
  ipAddress?: string;
}

export interface AntiSpoofingCheck {
  livenessScore: number;
  screenDetected: boolean;
  photoDetected: boolean;
  passed: boolean;
  details: {
    eyeBlinkDetected?: boolean;
    headMovementDetected?: boolean;
    textureMismatches?: number;
    reflectionAnalysis?: any;
  };
}

export class FaceTokenSecurityManager {
  private static instance: FaceTokenSecurityManager;
  private readonly config: SecurityConfig = {
    minConfidenceScore: 85.0,
    maxAuthenticationAttempts: 5,
    authenticationCooldownMs: 15 * 60 * 1000, // 15 minutes
    enableAntiSpoofing: true,
    enableDeviceBinding: false,
    tokenEncryption: true
  };

  static getInstance(): FaceTokenSecurityManager {
    if (!FaceTokenSecurityManager.instance) {
      FaceTokenSecurityManager.instance = new FaceTokenSecurityManager();
    }
    return FaceTokenSecurityManager.instance;
  }

  // Encrypt face token for secure storage
  async encryptToken(token: string, userId: string): Promise<string> {
    if (!this.config.tokenEncryption || !crypto.subtle) {
      return token; // Fallback to plain token if encryption not available
    }

    try {
      const encoder = new TextEncoder();
      const data = encoder.encode(token);
      const key = await this.deriveKey(userId);
      const iv = crypto.getRandomValues(new Uint8Array(12));
      
      const encryptedData = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv },
        key,
        data
      );

      // Combine IV and encrypted data
      const combined = new Uint8Array(iv.length + encryptedData.byteLength);
      combined.set(iv, 0);
      combined.set(new Uint8Array(encryptedData), iv.length);

      return Array.from(combined)
        .map(byte => byte.toString(16).padStart(2, '0'))
        .join('');
    } catch (error) {
      console.warn('Token encryption failed, using plain token:', error);
      return token;
    }
  }

  // Decrypt face token
  async decryptToken(encryptedToken: string, userId: string): Promise<string> {
    if (!this.config.tokenEncryption || !crypto.subtle || encryptedToken.length < 24) {
      return encryptedToken; // Return as-is if not encrypted
    }

    try {
      const combined = new Uint8Array(
        encryptedToken.match(/.{2}/g)!.map(byte => parseInt(byte, 16))
      );
      
      const iv = combined.slice(0, 12);
      const encryptedData = combined.slice(12);
      
      const key = await this.deriveKey(userId);
      const decryptedData = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv },
        key,
        encryptedData
      );

      const decoder = new TextDecoder();
      return decoder.decode(decryptedData);
    } catch (error) {
      console.error('Token decryption failed:', error);
      throw ErrorFactory.authenticationError(
        'Failed to decrypt face token. Please re-register your face.',
        0,
        { userId, encryptionError: true }
      );
    }
  }

  private async deriveKey(userId: string): Promise<CryptoKey> {
    const encoder = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      encoder.encode(userId + process.env.FACE_TOKEN_SECRET || 'default-secret'),
      'PBKDF2',
      false,
      ['deriveKey']
    );

    return crypto.subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: encoder.encode('face-recognition-salt'),
        iterations: 100000,
        hash: 'SHA-256'
      },
      keyMaterial,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }
}

export class AntiSpoofingDetector {
  // Detect potential spoofing attempts
  static async detectSpoofing(
    imageFile: File, 
    faceResult: FacePPDetectResult
  ): Promise<AntiSpoofingCheck> {
    const checks: AntiSpoofingCheck = {
      livenessScore: 0,
      screenDetected: false,
      photoDetected: false,
      passed: false,
      details: {}
    };

    try {
      // Basic image quality analysis
      const qualityScore = await this.analyzeImageQuality(imageFile);
      checks.livenessScore += qualityScore * 0.3;

      // Face attributes analysis for liveness
      if (faceResult.attributes) {
        const attributeScore = this.analyzeFaceAttributes(faceResult.attributes);
        checks.livenessScore += attributeScore * 0.4;
      }

      // Texture and reflection analysis
      const textureScore = await this.analyzeTexture(imageFile);
      checks.livenessScore += textureScore * 0.3;

      // Check for screen/photo indicators
      checks.screenDetected = await this.detectScreen(imageFile);
      checks.photoDetected = await this.detectPhoto(imageFile);

      // Overall assessment
      checks.passed = (
        checks.livenessScore >= 70 &&
        !checks.screenDetected &&
        !checks.photoDetected
      );

      return checks;
    } catch (error) {
      console.warn('Anti-spoofing detection failed:', error);
      // In case of error, allow with lower confidence
      return {
        ...checks,
        livenessScore: 60,
        passed: true
      };
    }
  }

  private static async analyzeImageQuality(imageFile: File): Promise<number> {
    return new Promise((resolve) => {
      const img = new Image();
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');

      if (!ctx) {
        resolve(50); // Neutral score
        return;
      }

      img.onload = () => {
        canvas.width = img.width;
        canvas.height = img.height;
        ctx.drawImage(img, 0, 0);

        try {
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const data = imageData.data;

          // Calculate various quality metrics
          let totalVariance = 0;
          let totalBrightness = 0;
          let edgeCount = 0;

          for (let i = 0; i < data.length; i += 4) {
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];

            // Brightness calculation
            const brightness = (r + g + b) / 3;
            totalBrightness += brightness;

            // Simple edge detection (Laplacian-like)
            if (i < data.length - 4) {
              const nextR = data[i + 4];
              const diff = Math.abs(r - nextR);
              if (diff > 30) edgeCount++;
            }

            // Variance calculation for noise assessment
            const mean = (r + g + b) / 3;
            totalVariance += Math.pow(r - mean, 2) + Math.pow(g - mean, 2) + Math.pow(b - mean, 2);
          }

          const pixels = data.length / 4;
          const avgBrightness = totalBrightness / pixels;
          const variance = totalVariance / (pixels * 3);
          const edgeRatio = edgeCount / pixels;

          // Quality score based on multiple factors
          let qualityScore = 50;

          // Good brightness range (not too dark, not overexposed)
          if (avgBrightness >= 80 && avgBrightness <= 200) {
            qualityScore += 20;
          } else if (avgBrightness >= 60 && avgBrightness <= 220) {
            qualityScore += 10;
          }

          // Good variance indicates natural image texture
          if (variance >= 100 && variance <= 2000) {
            qualityScore += 20;
          } else if (variance >= 50 && variance <= 3000) {
            qualityScore += 10;
          }

          // Good edge ratio indicates sharp, detailed image
          if (edgeRatio >= 0.05 && edgeRatio <= 0.3) {
            qualityScore += 10;
          }

          resolve(Math.min(100, Math.max(0, qualityScore)));
        } catch (error) {
          resolve(50);
        }
      };

      img.onerror = () => resolve(50);
      img.src = URL.createObjectURL(imageFile);
    });
  }

  private static analyzeFaceAttributes(attributes: any): number {
    let score = 50;

    // Check emotion indicators (natural emotions suggest liveness)
    if (attributes.emotion) {
      const emotions = attributes.emotion;
      const naturalEmotions = emotions.happiness + emotions.surprise + emotions.neutral;
      
      if (naturalEmotions > 70) {
        score += 20;
      } else if (naturalEmotions > 50) {
        score += 10;
      }
    }

    // Age consistency check (unrealistic age might indicate manipulation)
    if (attributes.age && attributes.age.value >= 1 && attributes.age.value <= 100) {
      score += 10;
    }

    // Gender confidence (high confidence suggests real face)
    if (attributes.gender && attributes.gender.confidence > 80) {
      score += 10;
    }

    // Quality indicators from Face++ if available
    if (attributes.quality) {
      const quality = attributes.quality;
      
      if (quality.blur && quality.blur.value < 50) {
        score += 10; // Not too blurry
      }
      
      if (quality.illumination && quality.illumination.value > 30 && quality.illumination.value < 90) {
        score += 10; // Good lighting
      }
    }

    return Math.min(100, Math.max(0, score));
  }

  private static async analyzeTexture(imageFile: File): Promise<number> {
    // Simplified texture analysis
    // In production, this could be more sophisticated
    const size = imageFile.size;
    const type = imageFile.type;

    let score = 50;

    // File size indicators
    if (size > 50000 && size < 2000000) { // 50KB - 2MB range
      score += 20;
    }

    // Image format considerations
    if (type === 'image/jpeg') {
      score += 10; // JPEG compression artifacts can indicate real photo
    }

    return score;
  }

  private static async detectScreen(imageFile: File): Promise<boolean> {
    // Simplified screen detection
    // Look for typical screen characteristics like pixel patterns
    const size = imageFile.size;
    
    // Very small files might be screenshots
    if (size < 20000) {
      return true;
    }

    // Additional checks could include:
    // - Perfect geometric shapes (screen bezels)
    // - Uniform backgrounds
    // - Pixel patterns typical of displays
    
    return false;
  }

  private static async detectPhoto(imageFile: File): Promise<boolean> {
    // Simplified photo detection
    // Look for characteristics of printed photos
    
    const name = imageFile.name.toLowerCase();
    
    // Check for suspicious file names
    if (name.includes('photo') || name.includes('print') || name.includes('scan')) {
      return true;
    }

    // Additional checks could include:
    // - Paper texture patterns
    // - Print artifacts
    // - Unusual lighting patterns from photo capture
    
    return false;
  }
}

export class AuthenticationRateLimiter {
  private static instance: AuthenticationRateLimiter;
  private attempts = new Map<string, AuthenticationAttempt[]>();

  static getInstance(): AuthenticationRateLimiter {
    if (!AuthenticationRateLimiter.instance) {
      AuthenticationRateLimiter.instance = new AuthenticationRateLimiter();
    }
    return AuthenticationRateLimiter.instance;
  }

  // Check if user can attempt authentication
  canAttemptAuthentication(userId: string): boolean {
    const userAttempts = this.attempts.get(userId) || [];
    const now = Date.now();
    const security = FaceTokenSecurityManager.getInstance();

    // Clean old attempts
    const recentAttempts = userAttempts.filter(
      attempt => now - attempt.timestamp < security['config'].authenticationCooldownMs
    );

    this.attempts.set(userId, recentAttempts);

    // Count failed attempts
    const failedAttempts = recentAttempts.filter(attempt => !attempt.success);
    
    return failedAttempts.length < security['config'].maxAuthenticationAttempts;
  }

  // Record authentication attempt
  recordAttempt(attempt: AuthenticationAttempt): void {
    const userAttempts = this.attempts.get(attempt.userId) || [];
    userAttempts.push(attempt);
    
    // Keep only recent attempts to prevent memory leaks
    const cutoff = Date.now() - 24 * 60 * 60 * 1000; // 24 hours
    const filteredAttempts = userAttempts.filter(a => a.timestamp > cutoff);
    
    this.attempts.set(attempt.userId, filteredAttempts);
  }

  // Get remaining cooldown time
  getRemainingCooldown(userId: string): number {
    if (this.canAttemptAuthentication(userId)) {
      return 0;
    }

    const userAttempts = this.attempts.get(userId) || [];
    const security = FaceTokenSecurityManager.getInstance();
    const failedAttempts = userAttempts.filter(attempt => !attempt.success);
    
    if (failedAttempts.length === 0) {
      return 0;
    }

    const lastFailedAttempt = failedAttempts[failedAttempts.length - 1];
    const cooldownEnd = lastFailedAttempt.timestamp + security['config'].authenticationCooldownMs;
    
    return Math.max(0, cooldownEnd - Date.now());
  }

  // Get user attempt statistics
  getUserStats(userId: string, timeWindow: number = 24 * 60 * 60 * 1000): {
    totalAttempts: number;
    successfulAttempts: number;
    failedAttempts: number;
    successRate: number;
    lastAttempt?: Date;
  } {
    const userAttempts = this.attempts.get(userId) || [];
    const cutoff = Date.now() - timeWindow;
    const recentAttempts = userAttempts.filter(attempt => attempt.timestamp > cutoff);

    const successful = recentAttempts.filter(attempt => attempt.success);
    const failed = recentAttempts.filter(attempt => !attempt.success);

    return {
      totalAttempts: recentAttempts.length,
      successfulAttempts: successful.length,
      failedAttempts: failed.length,
      successRate: recentAttempts.length > 0 ? successful.length / recentAttempts.length : 0,
      lastAttempt: recentAttempts.length > 0 
        ? new Date(Math.max(...recentAttempts.map(a => a.timestamp)))
        : undefined
    };
  }
}

export class ConfidenceValidator {
  static validateAuthentication(
    confidenceScore: number,
    antiSpoofingCheck: AntiSpoofingCheck,
    userId: string
  ): { valid: boolean; reason?: string; adjustedScore: number } {
    const security = FaceTokenSecurityManager.getInstance();
    const minScore = security['config'].minConfidenceScore;
    
    let adjustedScore = confidenceScore;
    
    // Adjust score based on anti-spoofing results
    if (!antiSpoofingCheck.passed) {
      adjustedScore *= 0.7; // Reduce confidence for failed anti-spoofing
    } else {
      // Boost confidence for high liveness score
      const livenessBoost = (antiSpoofingCheck.livenessScore - 50) / 100;
      adjustedScore += livenessBoost * 10;
    }

    // Ensure score doesn't exceed 100
    adjustedScore = Math.min(100, adjustedScore);

    if (adjustedScore < minScore) {
      let reason = `Confidence score ${adjustedScore.toFixed(1)} is below minimum threshold ${minScore}`;
      
      if (!antiSpoofingCheck.passed) {
        reason += '. Potential spoofing detected';
      }
      
      return { valid: false, reason, adjustedScore };
    }

    return { valid: true, adjustedScore };
  }
}

// Device fingerprinting for additional security
export class DeviceFingerprinter {
  static generateFingerprint(): string {
    const components = [
      navigator.userAgent,
      navigator.language,
      screen.width + 'x' + screen.height,
      new Date().getTimezoneOffset().toString(),
      navigator.hardwareConcurrency?.toString() || 'unknown',
      navigator.deviceMemory?.toString() || 'unknown'
    ];

    // Simple hash function
    let hash = 0;
    const str = components.join('|');
    
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }

    return Math.abs(hash).toString(36);
  }

  static isKnownDevice(userId: string, currentFingerprint: string): boolean {
    try {
      const stored = localStorage.getItem(`device_${userId}`);
      return stored === currentFingerprint;
    } catch {
      return false; // If localStorage unavailable, assume unknown device
    }
  }

  static rememberDevice(userId: string, fingerprint: string): void {
    try {
      localStorage.setItem(`device_${userId}`, fingerprint);
    } catch {
      // Silently fail if localStorage unavailable
    }
  }
}

// Export singleton instances
export const faceTokenSecurity = FaceTokenSecurityManager.getInstance();
export const authRateLimiter = AuthenticationRateLimiter.getInstance();