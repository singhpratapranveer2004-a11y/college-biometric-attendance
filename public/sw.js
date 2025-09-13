const CACHE_NAME = 'biometric-attendance-v1.0.0';
const STATIC_CACHE_NAME = 'biometric-attendance-static-v1.0.0';
const DYNAMIC_CACHE_NAME = 'biometric-attendance-dynamic-v1.0.0';

// Files to cache for offline functionality
const STATIC_FILES = [
  '/',
  '/auth/signin',
  '/auth/register',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png',
  // Add other critical static assets
];

// API endpoints that should be cached
const API_CACHE_PATTERNS = [
  /^\/api\/student\/dashboard$/,
  /^\/api\/faculty\/dashboard$/,
  /^\/api\/test$/,
];

// Install event - cache static files
self.addEventListener('install', (event) => {
  console.log('Service Worker: Installing...');
  
  event.waitUntil(
    caches.open(STATIC_CACHE_NAME)
      .then((cache) => {
        console.log('Service Worker: Caching static files');
        return cache.addAll(STATIC_FILES);
      })
      .then(() => {
        console.log('Service Worker: Static files cached successfully');
        return self.skipWaiting();
      })
      .catch((error) => {
        console.error('Service Worker: Error caching static files', error);
      })
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  console.log('Service Worker: Activating...');
  
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            if (cacheName !== STATIC_CACHE_NAME && 
                cacheName !== DYNAMIC_CACHE_NAME && 
                cacheName !== CACHE_NAME) {
              console.log('Service Worker: Deleting old cache', cacheName);
              return caches.delete(cacheName);
            }
          })
        );
      })
      .then(() => {
        console.log('Service Worker: Activated successfully');
        return self.clients.claim();
      })
  );
});

// Fetch event - handle requests with caching strategy
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip cross-origin requests
  if (url.origin !== self.location.origin) {
    return;
  }

  // Handle different types of requests with appropriate strategies
  if (request.method === 'GET') {
    if (isStaticFile(request.url)) {
      // Cache First strategy for static files
      event.respondWith(cacheFirstStrategy(request));
    } else if (isApiRequest(request.url)) {
      // Network First strategy for API requests
      event.respondWith(networkFirstStrategy(request));
    } else {
      // Stale While Revalidate for other requests
      event.respondWith(staleWhileRevalidateStrategy(request));
    }
  } else {
    // For non-GET requests (POST, PUT, DELETE), always go to network
    event.respondWith(
      fetch(request).catch(() => {
        // Return offline page for failed navigation requests
        if (request.destination === 'document') {
          return caches.match('/offline.html') || 
                 new Response('You are offline. Please check your connection.', {
                   status: 503,
                   headers: { 'Content-Type': 'text/html' }
                 });
        }
        throw new Error('Network request failed');
      })
    );
  }
});

// Cache First Strategy - check cache first, then network
function cacheFirstStrategy(request) {
  return caches.match(request)
    .then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }
      
      return fetch(request)
        .then((networkResponse) => {
          // Cache successful responses
          if (networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(STATIC_CACHE_NAME)
              .then((cache) => {
                cache.put(request, responseClone);
              });
          }
          return networkResponse;
        })
        .catch(() => {
          // Return offline fallback if available
          return caches.match('/offline.html') || 
                 new Response('Content not available offline', { status: 503 });
        });
    });
}

// Network First Strategy - try network first, then cache
function networkFirstStrategy(request) {
  return fetch(request)
    .then((networkResponse) => {
      // Cache successful API responses
      if (networkResponse.status === 200) {
        const responseClone = networkResponse.clone();
        caches.open(DYNAMIC_CACHE_NAME)
          .then((cache) => {
            cache.put(request, responseClone);
          });
      }
      return networkResponse;
    })
    .catch(() => {
      // Fall back to cache if network fails
      return caches.match(request)
        .then((cachedResponse) => {
          if (cachedResponse) {
            return cachedResponse;
          }
          
          // Return error response for API requests
          if (isApiRequest(request.url)) {
            return new Response(JSON.stringify({
              success: false,
              error: 'You are offline. Please check your connection.',
              offline: true
            }), {
              status: 503,
              headers: { 'Content-Type': 'application/json' }
            });
          }
          
          throw new Error('No cache available');
        });
    });
}

// Stale While Revalidate Strategy - return cache immediately, update in background
function staleWhileRevalidateStrategy(request) {
  return caches.match(request)
    .then((cachedResponse) => {
      const fetchPromise = fetch(request)
        .then((networkResponse) => {
          if (networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(DYNAMIC_CACHE_NAME)
              .then((cache) => {
                cache.put(request, responseClone);
              });
          }
          return networkResponse;
        })
        .catch(() => null);

      // Return cached version immediately, fetch in background
      return cachedResponse || fetchPromise;
    });
}

// Helper function to check if request is for static files
function isStaticFile(url) {
  return STATIC_FILES.some(file => url.includes(file)) ||
         url.includes('.css') ||
         url.includes('.js') ||
         url.includes('.png') ||
         url.includes('.jpg') ||
         url.includes('.jpeg') ||
         url.includes('.svg') ||
         url.includes('.ico') ||
         url.includes('/manifest.json');
}

// Helper function to check if request is for API
function isApiRequest(url) {
  return url.includes('/api/') && 
         API_CACHE_PATTERNS.some(pattern => pattern.test(url));
}

// Background sync for failed requests
self.addEventListener('sync', (event) => {
  if (event.tag === 'background-sync') {
    console.log('Service Worker: Background sync triggered');
    event.waitUntil(replayFailedRequests());
  }
});

// Replay failed requests when back online
function replayFailedRequests() {
  // Implementation for replaying failed attendance submissions
  return Promise.resolve();
}

// Push notification handling
self.addEventListener('push', (event) => {
  console.log('Service Worker: Push notification received');
  
  const options = {
    body: event.data ? event.data.text() : 'New attendance notification',
    icon: '/icon-192.png',
    badge: '/icon-96.png',
    vibrate: [100, 50, 100],
    data: {
      dateOfArrival: Date.now(),
      primaryKey: 1
    },
    actions: [
      {
        action: 'view',
        title: 'View',
        icon: '/icon-96.png'
      },
      {
        action: 'close',
        title: 'Close',
        icon: '/icon-96.png'
      }
    ]
  };

  event.waitUntil(
    self.registration.showNotification('BiometricAttend', options)
  );
});

// Handle notification clicks
self.addEventListener('notificationclick', (event) => {
  console.log('Service Worker: Notification clicked');
  
  event.notification.close();

  if (event.action === 'view') {
    event.waitUntil(
      clients.openWindow('/')
    );
  }
});

// Message handling from main thread
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  
  if (event.data && event.data.type === 'CACHE_CLEAR') {
    event.waitUntil(
      caches.keys().then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => caches.delete(cacheName))
        );
      })
    );
  }
});
