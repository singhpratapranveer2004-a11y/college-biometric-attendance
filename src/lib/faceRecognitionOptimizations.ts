/**
 * Performance optimization system for face recognition
 * Includes caching, batch processing, image optimization, and performance monitoring
 */

import { FacePPDetectResult, FacePPCompareResult } from './facepp';

export interface CacheEntry {
  data: any;
  timestamp: number;
  ttl: number; // Time to live in milliseconds
}

export interface PerformanceMetrics {
  operation: string;
  duration: number;
  success: boolean;
  cacheHit?: boolean;
  imageSize?: number;
  faceCount?: number;
  timestamp: number;
}

export class FaceRecognitionCache {
  private static instance: FaceRecognitionCache;
  private cache = new Map<string, CacheEntry>();
  private maxSize = 100; // Maximum cache entries
  private defaultTTL = 5 * 60 * 1000; // 5 minutes

  static getInstance(): FaceRecognitionCache {
    if (!FaceRecognitionCache.instance) {
      FaceRecognitionCache.instance = new FaceRecognitionCache();
    }
    return FaceRecognitionCache.instance;
  }

  // Generate cache key from image data
  private async generateImageKey(imageData: ArrayBuffer): Promise<string> {
    if (crypto.subtle) {
      const hashBuffer = await crypto.subtle.digest('SHA-256', imageData);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    }
    
    // Fallback for environments without crypto.subtle
    const view = new Uint8Array(imageData.slice(0, 1024)); // Use first 1KB for hash
    let hash = 0;
    for (let i = 0; i < view.length; i++) {
      hash = ((hash << 5) - hash + view[i]) & 0xffffffff;
    }
    return hash.toString(36);
  }

  async set(key: string, data: any, ttl?: number): Promise<void> {
    // Clean expired entries first
    this.cleanExpired();
    
    // Remove oldest entries if cache is full
    if (this.cache.size >= this.maxSize) {
      const oldestKey = this.cache.keys().next().value;
      if (oldestKey) {
        this.cache.delete(oldestKey);
      }
    }
    
    this.cache.set(key, {
      data,
      timestamp: Date.now(),
      ttl: ttl || this.defaultTTL
    });
  }

  get(key: string): any | null {
    const entry = this.cache.get(key);
    
    if (!entry) {
      return null;
    }
    
    // Check if entry is expired
    if (Date.now() - entry.timestamp > entry.ttl) {
      this.cache.delete(key);
      return null;
    }
    
    return entry.data;
  }

  async cacheDetectionResult(imageFile: File, result: FacePPDetectResult[]): Promise<void> {
    try {
      const arrayBuffer = await imageFile.arrayBuffer();
      const key = `detect:${await this.generateImageKey(arrayBuffer)}`;
      await this.set(key, result, 10 * 60 * 1000); // Cache for 10 minutes
    } catch (error) {
      console.warn('Failed to cache detection result:', error);
    }
  }

  async getCachedDetectionResult(imageFile: File): Promise<FacePPDetectResult[] | null> {
    try {
      const arrayBuffer = await imageFile.arrayBuffer();
      const key = `detect:${await this.generateImageKey(arrayBuffer)}`;
      return this.get(key);
    } catch (error) {
      console.warn('Failed to get cached detection result:', error);
      return null;
    }
  }

  cacheComparisonResult(faceToken1: string, faceToken2: string, result: FacePPCompareResult): void {
    const key = `compare:${[faceToken1, faceToken2].sort().join(':')}`;
    this.set(key, result, 30 * 60 * 1000); // Cache for 30 minutes
  }

  getCachedComparisonResult(faceToken1: string, faceToken2: string): FacePPCompareResult | null {
    const key = `compare:${[faceToken1, faceToken2].sort().join(':')}`;
    return this.get(key);
  }

  private cleanExpired(): void {
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      if (now - entry.timestamp > entry.ttl) {
        this.cache.delete(key);
      }
    }
  }

  clear(): void {
    this.cache.clear();
  }

  getStats(): { size: number; maxSize: number; hitRate?: number } {
    return {
      size: this.cache.size,
      maxSize: this.maxSize
    };
  }
}

export class PerformanceMonitor {
  private static instance: PerformanceMonitor;
  private metrics: PerformanceMetrics[] = [];
  private maxMetrics = 1000;
  
  static getInstance(): PerformanceMonitor {
    if (!PerformanceMonitor.instance) {
      PerformanceMonitor.instance = new PerformanceMonitor();
    }
    return PerformanceMonitor.instance;
  }

  async measureOperation<T>(
    operation: string,
    fn: () => Promise<T>,
    metadata?: { imageSize?: number; faceCount?: number; cacheHit?: boolean }
  ): Promise<T> {
    const startTime = performance.now();
    let success = false;
    
    try {
      const result = await fn();
      success = true;
      return result;
    } catch (error) {
      throw error;
    } finally {
      const duration = performance.now() - startTime;
      
      this.recordMetric({
        operation,
        duration,
        success,
        timestamp: Date.now(),
        ...metadata
      });
    }
  }

  private recordMetric(metric: PerformanceMetrics): void {
    this.metrics.push(metric);
    
    // Keep only recent metrics
    if (this.metrics.length > this.maxMetrics) {
      this.metrics = this.metrics.slice(-this.maxMetrics);
    }
  }

  getAverageOperationTime(operation: string, timeWindow?: number): number {
    const cutoff = timeWindow ? Date.now() - timeWindow : 0;
    const relevantMetrics = this.metrics.filter(m => 
      m.operation === operation && m.success && m.timestamp > cutoff
    );
    
    if (relevantMetrics.length === 0) return 0;
    
    const totalTime = relevantMetrics.reduce((sum, m) => sum + m.duration, 0);
    return totalTime / relevantMetrics.length;
  }

  getSuccessRate(operation: string, timeWindow?: number): number {
    const cutoff = timeWindow ? Date.now() - timeWindow : 0;
    const relevantMetrics = this.metrics.filter(m => 
      m.operation === operation && m.timestamp > cutoff
    );
    
    if (relevantMetrics.length === 0) return 0;
    
    const successCount = relevantMetrics.filter(m => m.success).length;
    return successCount / relevantMetrics.length;
  }

  getCacheHitRate(operation: string, timeWindow?: number): number {
    const cutoff = timeWindow ? Date.now() - timeWindow : 0;
    const relevantMetrics = this.metrics.filter(m => 
      m.operation === operation && m.timestamp > cutoff && m.cacheHit !== undefined
    );
    
    if (relevantMetrics.length === 0) return 0;
    
    const cacheHits = relevantMetrics.filter(m => m.cacheHit).length;
    return cacheHits / relevantMetrics.length;
  }

  getPerformanceReport(timeWindow: number = 60 * 60 * 1000): {
    operations: Record<string, {
      avgTime: number;
      successRate: number;
      cacheHitRate: number;
      totalCalls: number;
    }>;
    overall: {
      totalOperations: number;
      avgSuccessRate: number;
      avgCacheHitRate: number;
    };
  } {
    const cutoff = Date.now() - timeWindow;
    const recentMetrics = this.metrics.filter(m => m.timestamp > cutoff);
    
    const operations: Record<string, any> = {};
    const operationNames = [...new Set(recentMetrics.map(m => m.operation))];
    
    operationNames.forEach(op => {
      const opMetrics = recentMetrics.filter(m => m.operation === op);
      operations[op] = {
        avgTime: this.getAverageOperationTime(op, timeWindow),
        successRate: this.getSuccessRate(op, timeWindow),
        cacheHitRate: this.getCacheHitRate(op, timeWindow),
        totalCalls: opMetrics.length
      };
    });
    
    const totalSuccess = recentMetrics.filter(m => m.success).length;
    const totalWithCache = recentMetrics.filter(m => m.cacheHit !== undefined);
    const totalCacheHits = totalWithCache.filter(m => m.cacheHit).length;
    
    return {
      operations,
      overall: {
        totalOperations: recentMetrics.length,
        avgSuccessRate: recentMetrics.length > 0 ? totalSuccess / recentMetrics.length : 0,
        avgCacheHitRate: totalWithCache.length > 0 ? totalCacheHits / totalWithCache.length : 0
      }
    };
  }
}

export class ImageOptimizer {
  // Optimize image for face recognition
  static async optimizeForFaceRecognition(imageFile: File): Promise<File> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      
      if (!ctx) {
        reject(new Error('Canvas context not available'));
        return;
      }
      
      img.onload = () => {
        const { width, height } = img;
        
        // Optimal dimensions for face recognition (balance between quality and performance)
        const MAX_DIMENSION = 1024;
        const MIN_DIMENSION = 480;
        
        let newWidth = width;
        let newHeight = height;
        
        // Resize if too large
        if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
          const ratio = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height);
          newWidth = Math.floor(width * ratio);
          newHeight = Math.floor(height * ratio);
        }
        
        // Upscale if too small (may help with face detection)
        if (width < MIN_DIMENSION && height < MIN_DIMENSION) {
          const ratio = MIN_DIMENSION / Math.max(width, height);
          newWidth = Math.floor(width * ratio);
          newHeight = Math.floor(height * ratio);
        }
        
        canvas.width = newWidth;
        canvas.height = newHeight;
        
        // Apply optimizations for face recognition
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        
        // Slight contrast and brightness enhancement
        ctx.filter = 'contrast(1.1) brightness(1.05)';
        
        ctx.drawImage(img, 0, 0, newWidth, newHeight);
        
        canvas.toBlob(blob => {
          if (blob) {
            const optimizedFile = new File(
              [blob], 
              imageFile.name.replace(/\.[^/.]+$/, '_optimized.jpg'), 
              { type: 'image/jpeg' }
            );
            resolve(optimizedFile);
          } else {
            reject(new Error('Failed to optimize image'));
          }
        }, 'image/jpeg', 0.9); // High quality JPEG
      };
      
      img.onerror = () => reject(new Error('Failed to load image for optimization'));
      img.src = URL.createObjectURL(imageFile);
    });
  }

  // Check if image needs optimization
  static needsOptimization(imageFile: File): boolean {
    const MAX_SIZE = 2 * 1024 * 1024; // 2MB
    const OPTIMAL_TYPES = ['image/jpeg', 'image/webp'];
    
    return (
      imageFile.size > MAX_SIZE ||
      !OPTIMAL_TYPES.includes(imageFile.type)
    );
  }

  // Get optimization recommendations
  static getOptimizationRecommendations(imageFile: File): string[] {
    const recommendations: string[] = [];
    
    if (imageFile.size > 5 * 1024 * 1024) {
      recommendations.push('Image is very large. Consider reducing size for faster processing.');
    }
    
    if (imageFile.type === 'image/png') {
      recommendations.push('PNG format detected. JPEG format is more efficient for photos.');
    }
    
    if (imageFile.size < 50 * 1024) {
      recommendations.push('Image is very small. Consider using a higher resolution image.');
    }
    
    return recommendations;
  }
}

export class BatchProcessor {
  private queue: Array<{
    id: string;
    operation: () => Promise<any>;
    resolve: (value: any) => void;
    reject: (error: any) => void;
  }> = [];
  
  private processing = false;
  private concurrency = 2; // Number of concurrent operations
  private delay = 100; // Delay between batches (ms)

  async addToQueue<T>(operation: () => Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      const id = Math.random().toString(36).substr(2, 9);
      this.queue.push({ id, operation, resolve, reject });
      
      if (!this.processing) {
        this.processQueue();
      }
    });
  }

  private async processQueue(): Promise<void> {
    if (this.processing || this.queue.length === 0) {
      return;
    }
    
    this.processing = true;
    
    while (this.queue.length > 0) {
      const batch = this.queue.splice(0, this.concurrency);
      
      // Process batch concurrently
      await Promise.all(batch.map(async (item) => {
        try {
          const result = await item.operation();
          item.resolve(result);
        } catch (error) {
          item.reject(error);
        }
      }));
      
      // Small delay between batches to prevent overwhelming the API
      if (this.queue.length > 0) {
        await new Promise(resolve => setTimeout(resolve, this.delay));
      }
    }
    
    this.processing = false;
  }

  getQueueSize(): number {
    return this.queue.length;
  }

  isProcessing(): boolean {
    return this.processing;
  }

  setConcurrency(concurrency: number): void {
    this.concurrency = Math.max(1, Math.min(concurrency, 5)); // Limit between 1-5
  }

  setDelay(delay: number): void {
    this.delay = Math.max(0, delay);
  }
}

// Export singleton instances
export const faceRecognitionCache = FaceRecognitionCache.getInstance();
export const performanceMonitor = PerformanceMonitor.getInstance();
export const batchProcessor = new BatchProcessor();