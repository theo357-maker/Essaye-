// sw.js - Service Worker principal
const CACHE_NAME = 'cs-lacolombe-v2.4.0';
const APP_VERSION = '2.4.0';

const urlsToCache = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon-72x72.png',
  '/icon-192x192.png',
  '/icon-512x512.png',
  '/firebase-messaging-sw.js',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css',
  'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'
];

// Installation
self.addEventListener('install', (event) => {
  console.log(`🛠️ Service Worker: Installation ${APP_VERSION}`);
  
  event.waitUntil(
    Promise.all([
      caches.open(CACHE_NAME)
        .then((cache) => {
          console.log('📦 Mise en cache des fichiers critiques');
          return cache.addAll(urlsToCache);
        }),
      self.skipWaiting()
    ])
  );
});

// Activation
self.addEventListener('activate', (event) => {
  console.log(`🎯 Service Worker: Activation ${APP_VERSION}`);
  
  event.waitUntil(
    Promise.all([
      caches.keys().then((cacheNames) => {
        return Promise.all(
          cacheNames.map((cacheName) => {
            if (cacheName !== CACHE_NAME) {
              console.log(`🗑️ Suppression ancien cache: ${cacheName}`);
              return caches.delete(cacheName);
            }
          })
        );
      }),
      self.clients.claim(),
      initializeFirebaseMessaging()
    ])
  );
});

// Initialiser Firebase Messaging dans le SW principal
async function initializeFirebaseMessaging() {
  try {
    // Vérifier si Firebase Messaging SW est enregistré
    const registrations = await self.registrations;
    console.log('🔧 Initialisation Firebase Messaging dans SW principal');
  } catch (error) {
    console.error('❌ Erreur initialisation Firebase:', error);
  }
}

// Gérer les messages des clients
self.addEventListener('message', async (event) => {
  const { type, data } = event.data || {};
  
  switch (type) {
    case 'REGISTER_FCM_TOKEN':
      console.log('📝 Enregistrement token FCM:', data.token);
      await saveFCMToken(data.token, data.parentId);
      break;
      
    case 'SEND_NOTIFICATION':
      await sendFirebaseNotification(data);
      break;
      
    case 'CHECK_NEW_DATA':
      await checkForNewData();
      break;
      
    case 'UPDATE_BADGE':
      if ('setAppBadge' in navigator) {
        if (data.count > 0) {
          navigator.setAppBadge(data.count);
        } else {
          navigator.clearAppBadge();
        }
      }
      break;
  }
});

// Sauvegarder le token FCM
async function saveFCMToken(token, parentId) {
  try {
    const response = await fetch('https://us-central1-theo1d.cloudfunctions.net/saveFCMToken', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, parentId })
    });
    
    if (response.ok) {
      console.log('✅ Token FCM sauvegardé');
    }
  } catch (error) {
    console.error('❌ Erreur sauvegarde token:', error);
  }
}

// Envoyer une notification via Firebase
async function sendFirebaseNotification(notificationData) {
  try {
    const response = await fetch('https://us-central1-theo1d.cloudfunctions.net/sendNotification', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(notificationData)
    });
    
    if (!response.ok) {
      throw new Error('Erreur envoi notification');
    }
    
    console.log('📤 Notification envoyée via Firebase');
  } catch (error) {
    console.error('❌ Erreur envoi notification:', error);
  }
}

// Vérifier les nouvelles données
async function checkForNewData() {
  console.log('🔍 Vérification des nouvelles données...');
  
  try {
    // Ici, vous pourriez faire des requêtes périodiques
    // Pour vérifier les nouvelles données
  } catch (error) {
    console.error('❌ Erreur vérification données:', error);
  }
}

// Stratégie de cache
self.addEventListener('fetch', (event) => {
  const request = event.request;
  
  // Ignorer les requêtes Firebase
  if (request.url.includes('firebase') || 
      request.url.includes('googleapis') ||
      request.url.includes('cloudfunctions')) {
    return;
  }
  
  // Network First pour les pages HTML
  if (request.headers.get('accept')?.includes('text/html')) {
    event.respondWith(
      fetch(request)
        .then(response => {
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then(cache => {
            cache.put(request, responseClone);
          });
          return response;
        })
        .catch(() => caches.match(request) || caches.match('/index.html'))
    );
    return;
  }
  
  // Cache First pour les autres ressources
  event.respondWith(
    caches.match(request)
      .then(cachedResponse => {
        if (cachedResponse) {
          return cachedResponse;
        }
        
        return fetch(request)
          .then(response => {
            if (request.method === 'GET') {
              const responseClone = response.clone();
              caches.open(CACHE_NAME).then(cache => {
                cache.put(request, responseClone);
              });
            }
            return response;
          })
          .catch(() => {
            if (request.destination === 'image') {
              return caches.match('/icon-192x192.png');
            }
            return new Response('Hors ligne', { status: 503 });
          });
      })
  );
});

console.log('✅ Service Worker principal chargé');