export const notificationsSupported = () => 'Notification' in window;

export const notificationPermission = (): NotificationPermission =>
  notificationsSupported() ? Notification.permission : 'denied';

/** Service workers need https (or localhost); they are not available to a file opened from disk. */
const canUseWorker = () => 'serviceWorker' in navigator && location.protocol !== 'file:';

export function registerWorker() {
  if (!canUseWorker()) return;
  // Added here, not in index.html, so the single-file copy never requests it.
  const manifest = document.createElement('link');
  manifest.rel = 'manifest';
  manifest.href = 'manifest.webmanifest';
  document.head.append(manifest);
  navigator.serviceWorker.register('sw.js').catch(() => {
    /* the app still works; phones just cannot show system notifications */
  });
}

/** The active service worker, waiting a few seconds if it is still starting. */
function activeWorker(): Promise<ServiceWorkerRegistration | undefined> {
  if (!canUseWorker()) return Promise.resolve(undefined);
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<undefined>((resolve) => setTimeout(resolve, 4000)),
  ]);
}

/** Shows a system notification. Returns null on success, otherwise why it failed. */
export async function notify(title: string, body: string, tag?: string): Promise<string | null> {
  if (notificationPermission() !== 'granted') return 'Notification permission has not been granted.';
  let worker: ServiceWorkerRegistration | undefined;
  try {
    // Phones only allow notifications through a service worker.
    worker = await activeWorker();
    if (worker) await worker.showNotification(title, { body, tag, icon: 'icon-192.png' });
    else new Notification(title, { body, tag });
    return null;
  } catch (error) {
    if (location.protocol === 'file:') return 'This copy was opened from a file. A phone needs the https web address.';
    if (!window.isSecureContext) return 'The address is not secure. Open the app with an https address.';
    if (!worker) return 'The background helper (sw.js) did not start. Check that all 5 files were uploaded, then reload. Private tabs and in-app browsers do not support it.';
    return (error as Error).message;
  }
}
