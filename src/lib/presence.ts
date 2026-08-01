/**
 * Formats a last-active timestamp into a Nexus-style status string.
 */
export function formatLastSeen(lastActive?: string, isOnline?: boolean): string {
  if (isOnline) return 'online';
  if (!lastActive) return 'last seen recently';

  const lastSeen = new Date(lastActive);
  if (isNaN(lastSeen.getTime())) return 'last seen recently';

  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - lastSeen.getTime()) / 1000);

  if (diffInSeconds < 30) return 'online';
  if (diffInSeconds < 60) return 'last seen just now';
  
  if (diffInSeconds < 3600) {
    const mins = Math.max(1, Math.floor(diffInSeconds / 60));
    return `last seen ${mins} ${mins === 1 ? 'minute' : 'minutes'} ago`;
  }
  
  const diffInHours = Math.floor(diffInSeconds / 3600);
  if (diffInHours < 24) {
    const isToday = lastSeen.getDate() === now.getDate() && 
                    lastSeen.getMonth() === now.getMonth() && 
                    lastSeen.getFullYear() === now.getFullYear();
    if (isToday) {
      return `last seen today at ${lastSeen.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })}`;
    }
    
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    const isYesterday = lastSeen.getDate() === yesterday.getDate() && 
                        lastSeen.getMonth() === yesterday.getMonth() && 
                        lastSeen.getFullYear() === yesterday.getFullYear();
    if (isYesterday) {
      return `last seen yesterday at ${lastSeen.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })}`;
    }

    return `last seen ${diffInHours} ${diffInHours === 1 ? 'hour' : 'hours'} ago`;
  }

  const diffInDays = Math.floor(diffInHours / 24);
  if (diffInDays < 7) {
    return `last seen ${diffInDays} ${diffInDays === 1 ? 'day' : 'days'} ago`;
  }

  return `last seen on ${lastSeen.toLocaleDateString([], { month: 'short', day: 'numeric' })} at ${lastSeen.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })}`;
}
