/*
 * Service worker for desktop notifications. Mobile browsers (Android Chrome)
 * only show notifications through a service worker; desktop browsers use it too.
 * A click focuses an open tab and asks it to open the notification's page,
 * or opens a new tab on that page.
 */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const path = event.notification.data?.path || "/";

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const client = windows.find((candidate) => new URL(candidate.url).origin === self.location.origin);
      if (client) {
        await client.focus();
        client.postMessage({ type: "desktop-notification-click", path });
        return;
      }
      await self.clients.openWindow(new URL(path, self.location.origin).href);
    })()
  );
});
