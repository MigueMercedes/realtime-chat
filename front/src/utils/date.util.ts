/**
 * Format a date to show "Last seen" in a user-friendly way
 */
export function formatLastSeen(lastSeen: string | undefined): string {
  if (!lastSeen) {
    return 'Never';
  }

  const now = new Date();
  const seenDate = new Date(lastSeen);
  const diffMs = now.getTime() - seenDate.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) {
    return 'Just now';
  } else if (diffMins < 60) {
    return `${diffMins} ${diffMins === 1 ? 'minute' : 'minutes'} ago`;
  } else if (diffHours < 24) {
    return `${diffHours} ${diffHours === 1 ? 'hour' : 'hours'} ago`;
  } else if (diffDays < 7) {
    return `${diffDays} ${diffDays === 1 ? 'day' : 'days'} ago`;
  } else {
    // For older dates, show the actual date
    return seenDate.toLocaleDateString([], { month: 'short', day: 'numeric' });
  }
}
