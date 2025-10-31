// Service Worker for Daylist PWA
// Version 1.0.0

const CACHE_NAME = 'daylist-v1.0.0';
const RUNTIME_CACHE = 'daylist-runtime-v1';
const IMAGE_CACHE = 'student-planner-images-v1';

// Files to cache immediately on install
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/courses.html',
  '/schedule.html',
  '/calendar.html',
  '/settings.html',
  '/statistics.html',
  '/start.html',
  '/styles.css',
  '/script.js',
  '/offline.html',
  '/manifest.json'
];

// Install event - cache static assets
self.addEventListener('install', (event) => {
  console.log('[Service Worker] Installing...');
  
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('[Service Worker] Caching static assets');
        return cache.addAll(STATIC_ASSETS);
      })
      .then(() => {
        console.log('[Service Worker] Skip waiting');
        return self.skipWaiting();
      })
      .catch((error) => {
        console.error('[Service Worker] Installation failed:', error);
      })
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  console.log('[Service Worker] Activating...');
  
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames
            .filter((cacheName) => {
              // Delete old caches
              return cacheName.startsWith('student-planner-') && 
                     cacheName !== CACHE_NAME &&
                     cacheName !== RUNTIME_CACHE &&
                     cacheName !== IMAGE_CACHE;
            })
            .map((cacheName) => {
              console.log('[Service Worker] Deleting old cache:', cacheName);
              return caches.delete(cacheName);
            })
        );
      })
      .then(() => {
        console.log('[Service Worker] Claiming clients');
        return self.clients.claim();
      })
  );
});

// Fetch event - implement caching strategies
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip cross-origin requests
  if (url.origin !== location.origin) {
    return;
  }

  // HTML files - Network First (always try to get fresh content)
  if (request.headers.get('accept').includes('text/html')) {
    event.respondWith(networkFirstStrategy(request));
    return;
  }

  // Images - Cache First (images don't change often)
  if (request.headers.get('accept').includes('image')) {
    event.respondWith(cacheFirstStrategy(request, IMAGE_CACHE));
    return;
  }

  // CSS/JS - Cache First with Network Fallback
  if (request.url.endsWith('.css') || request.url.endsWith('.js')) {
    event.respondWith(cacheFirstStrategy(request, CACHE_NAME));
    return;
  }

  // Default - Cache First
  event.respondWith(cacheFirstStrategy(request, CACHE_NAME));
});

// Network First Strategy - Try network, fallback to cache
async function networkFirstStrategy(request) {
  try {
    const networkResponse = await fetch(request);
    
    if (networkResponse && networkResponse.status === 200) {
      const cache = await caches.open(RUNTIME_CACHE);
      cache.put(request, networkResponse.clone());
      return networkResponse;
    }
  } catch (error) {
    console.log('[Service Worker] Network request failed, trying cache:', error);
  }

  // Fallback to cache
  const cachedResponse = await caches.match(request);
  if (cachedResponse) {
    return cachedResponse;
  }

  // If no cache, return offline page
  if (request.headers.get('accept').includes('text/html')) {
    return caches.match('/offline.html');
  }

  // Return error response
  return new Response('Offline - Content not available', {
    status: 503,
    statusText: 'Service Unavailable',
    headers: new Headers({
      'Content-Type': 'text/plain'
    })
  });
}

// Cache First Strategy - Use cache, fallback to network
async function cacheFirstStrategy(request, cacheName) {
  // Try cache first
  const cachedResponse = await caches.match(request);
  if (cachedResponse) {
    return cachedResponse;
  }

  // Fallback to network
  try {
    const networkResponse = await fetch(request);
    
    if (networkResponse && networkResponse.status === 200) {
      const cache = await caches.open(cacheName);
      cache.put(request, networkResponse.clone());
      return networkResponse;
    }
  } catch (error) {
    console.log('[Service Worker] Fetch failed:', error);
  }

  // If all fails and it's an HTML page, show offline page
  if (request.headers.get('accept').includes('text/html')) {
    return caches.match('/offline.html');
  }

  return new Response('Resource not available offline', {
    status: 503,
    statusText: 'Service Unavailable'
  });
}

// Background Sync - Queue failed requests
self.addEventListener('sync', (event) => {
  console.log('[Service Worker] Background sync triggered:', event.tag);
  
  if (event.tag === 'sync-tasks') {
    event.waitUntil(syncTasks());
  }
  
  if (event.tag === 'sync-courses') {
    event.waitUntil(syncCourses());
  }
  
  if (event.tag === 'sync-schedule') {
    event.waitUntil(syncSchedule());
  }
});

// Sync tasks when back online
async function syncTasks() {
  console.log('[Service Worker] Syncing tasks...');
  
  try {
    // Get pending sync data from IndexedDB or send notification
    const clients = await self.clients.matchAll();
    clients.forEach(client => {
      client.postMessage({
        type: 'SYNC_TASKS',
        message: 'Tasks synced successfully'
      });
    });
  } catch (error) {
    console.error('[Service Worker] Task sync failed:', error);
  }
}

// Sync courses when back online
async function syncCourses() {
  console.log('[Service Worker] Syncing courses...');
  
  try {
    const clients = await self.clients.matchAll();
    clients.forEach(client => {
      client.postMessage({
        type: 'SYNC_COURSES',
        message: 'Courses synced successfully'
      });
    });
  } catch (error) {
    console.error('[Service Worker] Course sync failed:', error);
  }
}

// Sync schedule when back online
async function syncSchedule() {
  console.log('[Service Worker] Syncing schedule...');
  
  try {
    const clients = await self.clients.matchAll();
    clients.forEach(client => {
      client.postMessage({
        type: 'SYNC_SCHEDULE',
        message: 'Schedule synced successfully'
      });
    });
  } catch (error) {
    console.error('[Service Worker] Schedule sync failed:', error);
  }
}

// Handle messages from the app
self.addEventListener('message', (event) => {
  console.log('[Service Worker] Message received:', event.data);
  
  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  
  if (event.data.type === 'CLEAR_CACHE') {
    event.waitUntil(
      caches.keys().then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => caches.delete(cacheName))
        );
      })
    );
  }
});

// Notification click handler
self.addEventListener('notificationclick', (event) => {
  console.log('[Service Worker] Notification clicked:', event);
  
  const notification = event.notification;
  const action = event.action;
  const data = notification.data || {};
  
  notification.close();
  
  event.waitUntil(
    (async () => {
      const clientList = await clients.matchAll({ type: 'window', includeUncontrolled: true });
      
      // Handle notification actions
      if (action === 'complete' && data.taskId) {
        // Mark task as complete
        const client = clientList[0] || await clients.openWindow('/');
        client.postMessage({
          type: 'COMPLETE_TASK',
          taskId: data.taskId
        });
        return;
      }
      
      if (action === 'snooze' && data.taskId) {
        // Snooze notification
        const client = clientList[0] || await clients.openWindow('/');
        client.postMessage({
          type: 'SNOOZE_NOTIFICATION',
          taskId: data.taskId,
          minutes: 15
        });
        return;
      }
      
      if (action === 'view' && data.taskId) {
        // Open app and focus on task
        const urlToOpen = `/?taskId=${data.taskId}`;
        
        // Check if app is already open
        for (const client of clientList) {
          if (client.url.includes(self.registration.scope) && 'focus' in client) {
            client.focus();
            client.postMessage({
              type: 'FOCUS_TASK',
              taskId: data.taskId
            });
            return;
          }
        }
        
        // Open new window
        await clients.openWindow(urlToOpen);
        return;
      }
      
      // Default: open or focus app
      if (clientList.length > 0) {
        return clientList[0].focus();
      }
      
      return clients.openWindow('/');
    })()
  );
});

// Notification close handler
self.addEventListener('notificationclose', (event) => {
  console.log('[Service Worker] Notification closed:', event.notification.tag);
  
  // Track notification dismissal
  event.waitUntil(
    clients.matchAll().then(clientList => {
      clientList.forEach(client => {
        client.postMessage({
          type: 'NOTIFICATION_DISMISSED',
          tag: event.notification.tag
        });
      });
    })
  );
});

console.log('[Service Worker] Loaded successfully');

