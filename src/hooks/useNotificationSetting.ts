import { useState } from 'react';
import { useData } from '../context/DataContext';
import { useToast } from '../context/ToastContext';
import { notificationPermission, notificationsSupported, notify } from '../lib/notify';

export function useNotificationSetting() {
  const { data, updateSettings } = useData();
  const toast = useToast();
  const [permission, setPermission] = useState(notificationPermission);

  const test = async () => {
    const problem = await notify('MyDay Planner', 'Notifications are working.');
    if (problem) toast(`Could not show a notification. ${problem}`, 'error');
    else toast('Test sent. If nothing popped up, check this device\'s notification settings for the browser.');
  };

  const setEnabled = async (on: boolean) => {
    if (!on) return void updateSettings({ notificationsEnabled: false });
    if (!notificationsSupported()) {
      return toast('This browser does not support notifications. On iPhone, add the app to the Home Screen first.', 'error');
    }
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result !== 'granted') return toast('Notifications were not allowed. In-app reminders still work.', 'error');
    await updateSettings({ notificationsEnabled: true }, false);
    await test();
  };

  return { enabled: data.settings.notificationsEnabled && permission === 'granted', permission, setEnabled, test };
}
