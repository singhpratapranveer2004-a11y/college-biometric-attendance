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

  async getCachedDetectionResult(imageFile: File): Promise<FacePPDetectResult[] | null> {\n    try {\n      const arrayBuffer = await imageFile.arrayBuffer();\n      const key = `detect:${await this.generateImageKey(arrayBuffer)}`;\n      return this.get(key);\n    } catch (error) {\n      console.warn('Failed to get cached detection result:', error);\n      return null;\n    }\n  }

  cacheComparisonResult(faceToken1: string, faceToken2: string, result: FacePPCompareResult): void {\n    const key = `compare:${[faceToken1, faceToken2].sort().join(':')}`;\n    this.set(key, result, 30 * 60 * 1000); // Cache for 30 minutes\n  }

  getCachedComparisonResult(faceToken1: string, faceToken2: string): FacePPCompareResult | null {\n    const key = `compare:${[faceToken1, faceToken2].sort().join(':')}`;\n    return this.get(key);\n  }

  private cleanExpired(): void {\n    const now = Date.now();\n    for (const [key, entry] of this.cache.entries()) {\n      if (now - entry.timestamp > entry.ttl) {\n        this.cache.delete(key);\n      }\n    }\n  }

  clear(): void {\n    this.cache.clear();\n  }

  getStats(): { size: number; maxSize: number; hitRate?: number } {\n    return {\n      size: this.cache.size,\n      maxSize: this.maxSize\n    };\n  }
}

export class PerformanceMonitor {\n  private static instance: PerformanceMonitor;\n  private metrics: PerformanceMetrics[] = [];\n  private maxMetrics = 1000;\n  
  static getInstance(): PerformanceMonitor {\n    if (!PerformanceMonitor.instance) {\n      PerformanceMonitor.instance = new PerformanceMonitor();\n    }\n    return PerformanceMonitor.instance;\n  }

  async measureOperation<T>(\n    operation: string,\n    fn: () => Promise<T>,\n    metadata?: { imageSize?: number; faceCount?: number; cacheHit?: boolean }\n  ): Promise<T> {\n    const startTime = performance.now();\n    let success = false;\n    \n    try {\n      const result = await fn();\n      success = true;\n      return result;\n    } catch (error) {\n      throw error;\n    } finally {\n      const duration = performance.now() - startTime;\n      \n      this.recordMetric({\n        operation,\n        duration,\n        success,\n        timestamp: Date.now(),\n        ...metadata\n      });\n    }\n  }

  private recordMetric(metric: PerformanceMetrics): void {\n    this.metrics.push(metric);\n    \n    // Keep only recent metrics\n    if (this.metrics.length > this.maxMetrics) {\n      this.metrics = this.metrics.slice(-this.maxMetrics);\n    }\n  }

  getAverageOperationTime(operation: string, timeWindow?: number): number {\n    const cutoff = timeWindow ? Date.now() - timeWindow : 0;\n    const relevantMetrics = this.metrics.filter(m => \n      m.operation === operation && m.success && m.timestamp > cutoff\n    );\n    \n    if (relevantMetrics.length === 0) return 0;\n    \n    const totalTime = relevantMetrics.reduce((sum, m) => sum + m.duration, 0);\n    return totalTime / relevantMetrics.length;\n  }

  getSuccessRate(operation: string, timeWindow?: number): number {\n    const cutoff = timeWindow ? Date.now() - timeWindow : 0;\n    const relevantMetrics = this.metrics.filter(m => \n      m.operation === operation && m.timestamp > cutoff\n    );\n    \n    if (relevantMetrics.length === 0) return 0;\n    \n    const successCount = relevantMetrics.filter(m => m.success).length;\n    return successCount / relevantMetrics.length;\n  }

  getCacheHitRate(operation: string, timeWindow?: number): number {\n    const cutoff = timeWindow ? Date.now() - timeWindow : 0;\n    const relevantMetrics = this.metrics.filter(m => \n      m.operation === operation && m.timestamp > cutoff && m.cacheHit !== undefined\n    );\n    \n    if (relevantMetrics.length === 0) return 0;\n    \n    const cacheHits = relevantMetrics.filter(m => m.cacheHit).length;\n    return cacheHits / relevantMetrics.length;\n  }

  getPerformanceReport(timeWindow: number = 60 * 60 * 1000): {\n    operations: Record<string, {\n      avgTime: number;\n      successRate: number;\n      cacheHitRate: number;\n      totalCalls: number;\n    }>;\n    overall: {\n      totalOperations: number;\n      avgSuccessRate: number;\n      avgCacheHitRate: number;\n    };\n  } {\n    const cutoff = Date.now() - timeWindow;\n    const recentMetrics = this.metrics.filter(m => m.timestamp > cutoff);\n    \n    const operations: Record<string, any> = {};\n    const operationNames = [...new Set(recentMetrics.map(m => m.operation))];\n    \n    operationNames.forEach(op => {\n      const opMetrics = recentMetrics.filter(m => m.operation === op);\n      operations[op] = {\n        avgTime: this.getAverageOperationTime(op, timeWindow),\n        successRate: this.getSuccessRate(op, timeWindow),\n        cacheHitRate: this.getCacheHitRate(op, timeWindow),\n        totalCalls: opMetrics.length\n      };\n    });\n    \n    const totalSuccess = recentMetrics.filter(m => m.success).length;\n    const totalWithCache = recentMetrics.filter(m => m.cacheHit !== undefined);\n    const totalCacheHits = totalWithCache.filter(m => m.cacheHit).length;\n    \n    return {\n      operations,\n      overall: {\n        totalOperations: recentMetrics.length,\n        avgSuccessRate: recentMetrics.length > 0 ? totalSuccess / recentMetrics.length : 0,\n        avgCacheHitRate: totalWithCache.length > 0 ? totalCacheHits / totalWithCache.length : 0\n      }\n    };\n  }
}

export class ImageOptimizer {\n  // Optimize image for face recognition\n  static async optimizeForFaceRecognition(imageFile: File): Promise<File> {\n    return new Promise((resolve, reject) => {\n      const img = new Image();\n      const canvas = document.createElement('canvas');\n      const ctx = canvas.getContext('2d');\n      \n      if (!ctx) {\n        reject(new Error('Canvas context not available'));\n        return;\n      }\n      \n      img.onload = () => {\n        const { width, height } = img;\n        \n        // Optimal dimensions for face recognition (balance between quality and performance)\n        const MAX_DIMENSION = 1024;\n        const MIN_DIMENSION = 480;\n        \n        let newWidth = width;\n        let newHeight = height;\n        \n        // Resize if too large\n        if (width > MAX_DIMENSION || height > MAX_DIMENSION) {\n          const ratio = Math.min(MAX_DIMENSION / width, MAX_DIMENSION / height);\n          newWidth = Math.floor(width * ratio);\n          newHeight = Math.floor(height * ratio);\n        }\n        \n        // Upscale if too small (may help with face detection)\n        if (width < MIN_DIMENSION && height < MIN_DIMENSION) {\n          const ratio = MIN_DIMENSION / Math.max(width, height);\n          newWidth = Math.floor(width * ratio);\n          newHeight = Math.floor(height * ratio);\n        }\n        \n        canvas.width = newWidth;\n        canvas.height = newHeight;\n        \n        // Apply optimizations for face recognition\n        ctx.imageSmoothingEnabled = true;\n        ctx.imageSmoothingQuality = 'high';\n        \n        // Slight contrast and brightness enhancement\n        ctx.filter = 'contrast(1.1) brightness(1.05)';\n        \n        ctx.drawImage(img, 0, 0, newWidth, newHeight);\n        \n        canvas.toBlob(blob => {\n          if (blob) {\n            const optimizedFile = new File(\n              [blob], \n              imageFile.name.replace(/\\.[^/.]+$/, '_optimized.jpg'), \n              { type: 'image/jpeg' }\n            );\n            resolve(optimizedFile);\n          } else {\n            reject(new Error('Failed to optimize image'));\n          }\n        }, 'image/jpeg', 0.9); // High quality JPEG\n      };\n      \n      img.onerror = () => reject(new Error('Failed to load image for optimization'));\n      img.src = URL.createObjectURL(imageFile);\n    });\n  }\n\n  // Check if image needs optimization\n  static needsOptimization(imageFile: File): boolean {\n    const MAX_SIZE = 2 * 1024 * 1024; // 2MB\n    const OPTIMAL_TYPES = ['image/jpeg', 'image/webp'];\n    \n    return (\n      imageFile.size > MAX_SIZE ||\n      !OPTIMAL_TYPES.includes(imageFile.type)\n    );\n  }\n\n  // Get optimization recommendations\n  static getOptimizationRecommendations(imageFile: File): string[] {\n    const recommendations: string[] = [];\n    \n    if (imageFile.size > 5 * 1024 * 1024) {\n      recommendations.push('Image is very large. Consider reducing size for faster processing.');\n    }\n    \n    if (imageFile.type === 'image/png') {\n      recommendations.push('PNG format detected. JPEG format is more efficient for photos.');\n    }\n    \n    if (imageFile.size < 50 * 1024) {\n      recommendations.push('Image is very small. Consider using a higher resolution image.');\n    }\n    \n    return recommendations;\n  }\n}

export class BatchProcessor {\n  private queue: Array<{\n    id: string;\n    operation: () => Promise<any>;\n    resolve: (value: any) => void;\n    reject: (error: any) => void;\n  }> = [];\n  \n  private processing = false;\n  private concurrency = 2; // Number of concurrent operations\n  private delay = 100; // Delay between batches (ms)\n\n  async addToQueue<T>(operation: () => Promise<T>): Promise<T> {\n    return new Promise((resolve, reject) => {\n      const id = Math.random().toString(36).substr(2, 9);\n      this.queue.push({ id, operation, resolve, reject });\n      \n      if (!this.processing) {\n        this.processQueue();\n      }\n    });\n  }\n\n  private async processQueue(): Promise<void> {\n    if (this.processing || this.queue.length === 0) {\n      return;\n    }\n    \n    this.processing = true;\n    \n    while (this.queue.length > 0) {\n      const batch = this.queue.splice(0, this.concurrency);\n      \n      // Process batch concurrently\n      await Promise.all(batch.map(async (item) => {\n        try {\n          const result = await item.operation();\n          item.resolve(result);\n        } catch (error) {\n          item.reject(error);\n        }\n      }));\n      \n      // Small delay between batches to prevent overwhelming the API\n      if (this.queue.length > 0) {\n        await new Promise(resolve => setTimeout(resolve, this.delay));\n      }\n    }\n    \n    this.processing = false;\n  }\n\n  getQueueSize(): number {\n    return this.queue.length;\n  }\n\n  isProcessing(): boolean {\n    return this.processing;\n  }\n\n  setConcurrency(concurrency: number): void {\n    this.concurrency = Math.max(1, Math.min(concurrency, 5)); // Limit between 1-5\n  }\n\n  setDelay(delay: number): void {\n    this.delay = Math.max(0, delay);\n  }\n}\n\n// Export singleton instances\nexport const faceRecognitionCache = FaceRecognitionCache.getInstance();\nexport const performanceMonitor = PerformanceMonitor.getInstance();\nexport const batchProcessor = new BatchProcessor();