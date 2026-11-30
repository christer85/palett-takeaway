// Service worker for Palett Backoffice: push-varsler og installerbar app.
// Ingen mellomlagring av sider – appen krever nett og viser alltid ferske data.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  event.waitUntil(
    (async () => {
      await self.registration.showNotification(data.title || "Palett", {
        body: data.body || "",
        icon: "/app/icon-192.png",
        badge: "/app/badge-96.png",
        tag: data.tag,
        data: { url: data.url || "/varsler" },
      });
      // Tall på app-ikonet
      if (self.navigator.setAppBadge) {
        const shown = await self.registration.getNotifications();
        self.navigator.setAppBadge(shown.length).catch(() => {});
      }
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/varsler", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const existing = windows.find((w) => new URL(w.url).origin === self.location.origin);
      if (existing) {
        await existing.focus();
        return existing.navigate(url);
      }
      return self.clients.openWindow(url);
    })(),
  );
});
