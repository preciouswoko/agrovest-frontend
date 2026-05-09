'use client';

/**
 * Register the AgroVest Service Worker.
 * Called once from the root layout on mount.
 */
export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined') return null;
  if (!('serviceWorker' in navigator)) {
    console.warn('[AgroVest SW] Service workers not supported in this browser');
    return null;
  }

  try {
    const registration = await navigator.serviceWorker.register('/sw.js', {
      scope: '/',
      updateViaCache: 'none',
    });

    registration.addEventListener('updatefound', () => {
      const newWorker = registration.installing;
      if (!newWorker) return;
      newWorker.addEventListener('statechange', () => {
        if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
          // New SW installed while page is open — notify user to refresh
          window.dispatchEvent(new CustomEvent('sw:update-available'));
        }
      });
    });

    console.info('[AgroVest SW] Registered:', registration.scope);
    return registration;
  } catch (err) {
    console.error('[AgroVest SW] Registration failed:', err);
    return null;
  }
}

/**
 * Request Background Sync permission and register a sync tag.
 * This ensures offline mutations are flushed even when the tab is closed.
 */
export async function requestBackgroundSync(): Promise<boolean> {
  try {
    const reg = await navigator.serviceWorker.ready;
    if ('sync' in reg) {
      await (reg.sync as { register: (tag: string) => Promise<void> }).register('agrovest-sync');
      return true;
    }
  } catch {}
  return false;
}

/**
 * Request push notification permission.
 * Used for server-pushed alerts (drought warnings, loan due dates).
 */
export async function requestPushPermission(): Promise<NotificationPermission> {
  if (!('Notification' in window)) return 'denied';
  if (Notification.permission === 'granted') return 'granted';
  return Notification.requestPermission();
}
