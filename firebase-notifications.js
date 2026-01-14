// firebase-notifications.js - Gestionnaire des notifications Firebase côté client

class FirebaseNotifications {
  constructor() {
    this.messaging = null;
    this.fcmToken = null;
    this.isInitialized = false;
    this.pendingNotifications = [];
  }
  
  // Initialiser Firebase Messaging
  async initialize(currentParent) {
    if (this.isInitialized || !currentParent) return;
    
    try {
      // Vérifier si Firebase Messaging est supporté
      const { isSupported } = await import('https://www.gstatic.com/firebasejs/9.22.1/firebase-messaging.js');
      
      if (!await isSupported()) {
        console.log('❌ Firebase Messaging non supporté');
        return false;
      }
      
      // Importer Firebase
      const { initializeApp } = await import('https://www.gstatic.com/firebasejs/9.22.1/firebase-app.js');
      const { getMessaging, getToken, onMessage } = await import('https://www.gstatic.com/firebasejs/9.22.1/firebase-messaging.js');
      
      // Configuration Firebase
      const firebaseConfig = {
        apiKey: "AIzaSyBn7VIddclO7KtrXb5sibCr9SjVLjOy-qI",
        authDomain: "theo1d.firebaseapp.com",
        projectId: "theo1d",
        storageBucket: "theo1d.firebasestorage.app",
        messagingSenderId: "269629842962",
        appId: "1:269629842962:web:a80a12b04448fe1e595acb",
        measurementId: "G-TNSG1XFMDZ"
      };
      
      // Initialiser l'app
      const app = initializeApp(firebaseConfig, 'Notifications');
      this.messaging = getMessaging(app);
      
      // Demander la permission
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') {
        console.log('❌ Permission notifications refusée');
        return false;
      }
      
      // Obtenir le token FCM
      const vapidKey = "BFc44CIL4VykUiY8_17s_HbUm5pRqhNhlFcy35H0XKuyFIq-2472MTfMZBfKMxW81DCHTkRB4xy_WaH-f3Ik2TM";
      this.fcmToken = await getToken(this.messaging, { 
        vapidKey: vapidKey,
        serviceWorkerRegistration: await navigator.serviceWorker.ready
      });
      
      if (!this.fcmToken) {
        console.log('❌ Impossible d\'obtenir le token FCM');
        return false;
      }
      
      console.log('✅ Token FCM obtenu:', this.fcmToken.substring(0, 30) + '...');
      
      // Sauvegarder le token dans Firestore
      await this.saveTokenToFirestore(currentParent.matricule);
      
      // Écouter les messages en temps réel
      this.setupMessageListener();
      
      // Configurer le Service Worker
      await this.configureServiceWorker();
      
      this.isInitialized = true;
      console.log('✅ Firebase Notifications initialisé');
      return true;
      
    } catch (error) {
      console.error('❌ Erreur initialisation Firebase:', error);
      return false;
    }
  }
  
  // Sauvegarder le token dans Firestore
  async saveTokenToFirestore(parentId) {
    try {
      // Utiliser votre instance Firestore existante
      const { doc, setDoc, serverTimestamp } = await import('https://www.gstatic.com/firebasejs/9.22.1/firebase-firestore.js');
      
      const tokenData = {
        token: this.fcmToken,
        parentId: parentId,
        platform: 'web',
        userAgent: navigator.userAgent,
        createdAt: serverTimestamp(),
        lastUsed: serverTimestamp(),
        notificationEnabled: true
      };
      
      // Sauvegarder dans la collection 'fcm_tokens'
      const tokenRef = doc(window.db, 'fcm_tokens', this.fcmToken);
      await setDoc(tokenRef, tokenData, { merge: true });
      
      console.log('✅ Token sauvegardé dans Firestore');
      
      // Mettre à jour le parent
      const parentRef = doc(window.db, 'parents', parentId);
      await setDoc(parentRef, {
        fcmToken: this.fcmToken,
        notificationEnabled: true,
        lastTokenUpdate: serverTimestamp()
      }, { merge: true });
      
    } catch (error) {
      console.error('❌ Erreur sauvegarde token Firestore:', error);
    }
  }
  
  // Configurer l'écouteur de messages
  setupMessageListener() {
    if (!this.messaging) return;
    
    const { onMessage } = require('firebase/messaging');
    
    onMessage(this.messaging, (payload) => {
      console.log('📨 Message reçu en premier plan:', payload);
      
      // Afficher une notification toast
      this.showInAppNotification(payload);
      
      // Mettre à jour le compteur
      this.updateNotificationCount(1);
      
      // Ajouter à la liste des notifications
      this.addToNotificationList(payload);
    });
  }
  
  // Afficher une notification dans l'application
  showInAppNotification(payload) {
    const notification = payload.notification || {};
    const data = payload.data || {};
    
    const toast = document.createElement('div');
    toast.className = 'notification-toast info';
    toast.innerHTML = `
      <div class="notification-header">
        <div class="notification-title">
          <i class="fas fa-bell"></i> ${notification.title || 'Notification'}
        </div>
        <button class="notification-close">&times;</button>
      </div>
      <div class="notification-body">
        <p>${notification.body || 'Nouveau message'}</p>
        <div class="notification-actions">
          <button class="btn btn-primary btn-sm" onclick="window.navigateToNotification('${data.page || 'dashboard'}', '${data.childId || ''}')">
            <i class="fas fa-eye"></i> Voir
          </button>
          <button class="btn btn-secondary btn-sm" onclick="this.closest('.notification-toast').remove()">
            Fermer
          </button>
        </div>
      </div>
    `;
    
    document.body.appendChild(toast);
    
    setTimeout(() => toast.classList.add('show'), 100);
    
    toast.querySelector('.notification-close').addEventListener('click', () => {
      toast.classList.remove('show');
      setTimeout(() => toast.remove(), 300);
    });
    
    setTimeout(() => {
      if (toast.parentNode) {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
      }
    }, 10000);
  }
  
  // Mettre à jour le compteur de notifications
  updateNotificationCount(increment = 1) {
    const countElement = document.getElementById('notification-count');
    if (countElement) {
      let currentCount = parseInt(countElement.textContent) || 0;
      currentCount += increment;
      countElement.textContent = currentCount;
      countElement.classList.remove('hidden');
      
      // Mettre à jour le badge de l'application
      if ('setAppBadge' in navigator) {
        navigator.setAppBadge(currentCount);
      }
    }
  }
  
  // Ajouter à la liste des notifications
  addToNotificationList(payload) {
    const notification = {
      id: `fcm_${Date.now()}`,
      title: payload.notification?.title || 'Notification',
      body: payload.notification?.body || 'Nouveau message',
      type: payload.data?.type || 'general',
      data: payload.data || {},
      timestamp: new Date().toISOString(),
      read: false,
      source: 'firebase'
    };
    
    // Ajouter à la liste globale
    if (window.notifications) {
      window.notifications.unshift(notification);
      
      // Sauvegarder dans localStorage
      const saved = JSON.parse(localStorage.getItem('parent_notifications') || '[]');
      saved.unshift(notification);
      if (saved.length > 50) saved.length = 50;
      localStorage.setItem('parent_notifications', JSON.stringify(saved));
    }
  }
  
  // Configurer le Service Worker
  async configureServiceWorker() {
    if (!navigator.serviceWorker) return;
    
    try {
      // Enregistrer le Service Worker Firebase
      const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js', {
        scope: '/',
        updateViaCache: 'none'
      });
      
      console.log('✅ Firebase Service Worker enregistré:', registration.scope);
      
      // Attendre l'activation
      if (registration.active) {
        await registration.active;
      }
      
    } catch (error) {
      console.error('❌ Erreur enregistrement Firebase SW:', error);
    }
  }
  
  // Envoyer une notification de test
  async sendTestNotification() {
    if (!this.fcmToken) {
      console.log('❌ Token FCM non disponible');
      return;
    }
    
    try {
      const response = await fetch('https://us-central1-theo1d.cloudfunctions.net/sendTestNotification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: this.fcmToken,
          title: '✅ Test Firebase Notifications',
          body: 'Les notifications Firebase fonctionnent correctement !',
          data: {
            type: 'test',
            page: 'dashboard',
            timestamp: new Date().toISOString()
          }
        })
      });
      
      if (response.ok) {
        console.log('✅ Notification de test envoyée');
        return true;
      }
      
    } catch (error) {
      console.error('❌ Erreur envoi notification test:', error);
    }
    
    return false;
  }
  
  // Vérifier l'état des notifications
  getStatus() {
    return {
      isInitialized: this.isInitialized,
      hasToken: !!this.fcmToken,
      permission: Notification.permission,
      hasServiceWorker: 'serviceWorker' in navigator,
      isOnline: navigator.onLine
    };
  }
}

// Exporter l'instance
window.firebaseNotifications = new FirebaseNotifications();