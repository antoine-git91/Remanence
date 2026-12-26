// Permet d'afficher les notifications sur Android (registration.showNotification).
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow("/"));
});
