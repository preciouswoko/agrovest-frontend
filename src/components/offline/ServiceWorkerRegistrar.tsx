'use client';

import { useEffect } from 'react';
import { registerServiceWorker, requestBackgroundSync } from '@/lib/offline/swRegister';
import { syncEngine } from '@/lib/offline/syncEngine';
import { idb } from '@/lib/offline/idb';
import toast from 'react-hot-toast';

export default function ServiceWorkerRegistrar() {
  useEffect(() => {
    async function init() {
      // Register SW
      await registerServiceWorker();

      // Open IndexedDB
      await idb.open();

      // Request background sync capability
      await requestBackgroundSync();

      // Listen for SW update notifications
      window.addEventListener('sw:update-available', () => {
        toast(
          (t) => (
            <div className="flex items-center gap-3">
              <span>App update available</span>
              <button
                onClick={() => { window.location.reload(); toast.dismiss(t.id); }}
                className="px-2 py-1 text-xs rounded bg-forest-600 text-white">
                Refresh
              </button>
            </div>
          ),
          { duration: Infinity, icon: '🔄' }
        );
      });

      // Initial sync on load (if online)
      if (navigator.onLine) {
        setTimeout(() => syncEngine.sync(), 2000);
      }

      // Auto-sync every 5 minutes while online
      const interval = setInterval(() => {
        if (navigator.onLine) syncEngine.sync();
      }, 5 * 60 * 1000);

      return () => clearInterval(interval);
    }

    init().catch(console.error);
  }, []);

  return null;
}
