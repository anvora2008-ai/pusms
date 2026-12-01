import { registerSW } from "virtual:pwa-register";

function isRefusedContext(): boolean {
  if (!import.meta.env.PROD) return true;
  if (window !== window.top) return true;
  const hostname = window.location.hostname.toLowerCase();
  if (new URLSearchParams(window.location.search).get("sw") === "off") return true;
  if (/(^|\.)lovableproject(?:-dev)?\.com$/.test(hostname)) return true;
  if (/(^|\.)beta\.lovable\.dev$/.test(hostname)) return true;
  if (hostname === "id-preview--5fa65090-a6ce-4243-9a41-38084a3f3f09.lovable.app") return true;
  if (hostname === "project--5fa65090-a6ce-4243-9a41-38084a3f3f09-dev.lovable.app") return true;
  if (/^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+\.(?:lovable\.app|gpt-eng\.com|gptengineer\.run)$/.test(hostname)) return true;
  return false;
}

async function unregisterAppWorkers() {
  if (!("serviceWorker" in navigator)) return;
  const registrations = await navigator.serviceWorker.getRegistrations();
  await Promise.all(registrations.filter((registration) => {
    const worker = registration.active ?? registration.waiting ?? registration.installing;
    return worker ? new URL(worker.scriptURL).pathname === "/sw.js" : true;
  }).map((registration) => registration.unregister()));
}

export async function registerOfflineSupport() {
  if (isRefusedContext()) {
    await unregisterAppWorkers();
    return;
  }
  const updateSW = registerSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return;
      const cacheName = `workbox-runtime-${registration.scope}`;
      void caches.open(cacheName).then(async (cache) => {
        if (!(await cache.match(location.pathname))) await cache.add(location.pathname);
      }).catch(() => undefined);
    },
    onOfflineReady() {
      window.dispatchEvent(new CustomEvent("ami-offline-ready"));
    },
  });
  void updateSW;
}
