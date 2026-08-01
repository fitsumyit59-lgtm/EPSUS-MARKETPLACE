import { notificationSound } from '../utils/notificationSound';

export function playNotificationSound(soundId?: string) {
  try {
    let chosen = soundId;
    if (!chosen) {
      try {
        const prefs = localStorage.getItem('eus_notif_preferences');
        if (prefs) {
          const parsed = JSON.parse(prefs);
          chosen = parsed.selectedSound;
        }
      } catch (e) {
        // ignore
      }
    }
    notificationSound.playTone(chosen || 'emerald_sparkle');
  } catch (err) {
    // Audio context error
  }
}

