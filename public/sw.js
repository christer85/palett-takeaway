// Service worker for push-varsler fra Palett Backoffice
self.addEventListener("push", (event) => {
  const data = event.data ? event.data.json() : {};
  event.waitUntil(
    self.registration.showNotification(data.title || "Palett", {
      body: data.body || "",
      icon: "/icon.png",
      data: { url: data.url || "/min" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(clients.openWindow(event.notification.data.url));
});
