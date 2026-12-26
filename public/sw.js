// Notifications du coach, y compris quand l'app est fermée.
self.addEventListener("push", (event) => {
  const { title = "Rémanence", body = "", workId } = event.data?.json() || {};
  event.waitUntil(
    self.registration.showNotification(title, { body, icon: "/icon-192.png", data: { workId } })
  );
});

// Toucher la notification ouvre la discussion du livre concerné.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const workId = event.notification.data?.workId;
  const url = workId ? `/?coach=${encodeURIComponent(workId)}` : "/";
  event.waitUntil(self.clients.openWindow(url));
});
