// Minimal service worker so the game can be installed as an app. It has no fetch handler
// and caches nothing, so every request goes straight to the server.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
