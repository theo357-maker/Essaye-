// firebase-messaging-sw.js - Service Worker spécialisé pour Firebase Cloud Messaging
importScripts('https://www.gstatic.com/firebasejs/9.22.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/9.22.1/firebase-messaging-compat.js');

const firebaseConfig = {
  apiKey: "AIzaSyBn7VIddclO7KtrXb5sibCr9SjVLjOy-qI",
  authDomain: "theo1d.firebaseapp.com",
  projectId: "theo1d",
  storageBucket: "theo1d.firebasestorage.app",
  messagingSenderId: "269629842962",
  appId: "1:269629842962:web:a80a12b04448fe1e595acb",
  measurementId: "G-TNSG1XFMDZ"
};

// Initialiser Firebase
firebase.initializeApp(firebaseConfig);
const messaging = firebase.messaging();

// Gestion des messages en arrière-plan
messaging.onBackgroundMessage(async (payload) => {
  console.log('[Firebase SW] 📨 Message reçu en arrière-plan:', payload);
  
  const notificationTitle = payload.notification?.title || 'CS La Colombe';
  const notificationBody = payload.notification?.body || 'Nouvelle notification';
  const notificationData = payload.data || {};
  const notificationImage = payload.notification?.image || '/icon-192x192.png';
  
  // Options de la notification
  const notificationOptions = {
    body: notificationBody,
    icon: '/icon-192x192.png',
    badge: '/icon-72x72.png',
    image: notificationImage,
    data: notificationData,
    tag: notificationData.type || 'general',
    renotify: true,
    requireInteraction: true,
    vibrate: [200, 100, 200, 100, 200],
    silent: false,
    timestamp: Date.now(),
    actions: [
      {
        action: 'open_app',
        title: '👁️ Voir'
      },
      {
        action: 'mark_read',
        title: '✅ Marquer comme lu'
      },
      {
        action: 'dismiss',
        title: '❌ Ignorer'
      }
    ]
  };
  
  // Afficher la notification
  await self.registration.showNotification(notificationTitle, notificationOptions);
  
  // Mettre à jour le badge
  if ('setAppBadge' in navigator) {
    const currentCount = parseInt(localStorage.getItem('notification_count') || '0') + 1;
    localStorage.setItem('notification_count', currentCount.toString());
    navigator.setAppBadge(currentCount).catch(console.error);
  }
  
  // Notifier les clients
  const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  clients.forEach(client => {
    client.postMessage({
      type: 'FIREBASE_BACKGROUND_MESSAGE',
      payload: payload,
      timestamp: Date.now()
    });
  });
});

// Gérer le clic sur les notifications
self.addEventListener('notificationclick', (event) => {
  console.log('[Firebase SW] 🔘 Notification cliquée:', event.notification.data);
  
  event.notification.close();
  const data = event.notification.data || {};
  
  event.waitUntil(
    (async () => {
      const clients = await self.clients.matchAll({ 
        type: 'window', 
        includeUncontrolled: true 
      });
      
      const urlToOpen = self.location.origin + '/index.html';
      
      // Chercher un client ouvert
      for (const client of clients) {
        if (client.url.includes(urlToOpen) && 'focus' in client) {
          await client.focus();
          client.postMessage({
            type: 'NOTIFICATION_CLICKED',
            data: data,
            page: data.page || 'dashboard',
            childId: data.childId || ''
          });
          return;
        }
      }
      
      // Ouvrir un nouvel onglet
      const newClient = await self.clients.openWindow(urlToOpen);
      if (newClient) {
        setTimeout(() => {
          newClient.postMessage({
            type: 'NOTIFICATION_CLICKED',
            data: data,
            page: data.page || 'dashboard',
            childId: data.childId || ''
          });
        }, 1500);
      }
    })()
  );
});

// Installer et activer
self.addEventListener('install', (event) => {
  console.log('[Firebase SW] 🛠️ Installation');
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  console.log('[Firebase SW] 🎯 Activation');
  event.waitUntil(self.clients.claim());
});