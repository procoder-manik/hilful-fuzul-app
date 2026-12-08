// শুধু অফলাইন পাতা ও আইকন জমা রাখে। কোনো পেজ, হিসাব বা ব্যক্তিগত তথ্য ফোনে জমা হয় না।
const CACHE = 'hf-v1';
const FILES = ['/offline.html', '/icons/icon-192.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.mode === 'navigate') {
    e.respondWith(fetch(request).catch(() => caches.match('/offline.html')));
  } else if (FILES.includes(new URL(request.url).pathname)) {
    e.respondWith(caches.match(request).then((hit) => hit || fetch(request)));
  }
});
