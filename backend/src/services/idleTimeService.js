/**
 * Dynamic idle time calculation: Idle Time = Current Time - Last Activity Time.
 */
function computeIdleTime(lastActivityAt) {
  if (!lastActivityAt) {
    return { idleTimeMinutes: null, idleTimeFormatted: 'No activity recorded' };
  }

  const now = new Date();
  const diffMs = now.getTime() - new Date(lastActivityAt).getTime();
  const diffMinutes = Math.max(0, Math.floor(diffMs / 60000));

  let formatted;
  if (diffMinutes < 1) {
    formatted = 'Active now';
  } else if (diffMinutes < 60) {
    formatted = `${diffMinutes}m idle`;
  } else if (diffMinutes < 1440) {
    const hours = Math.floor(diffMinutes / 60);
    const mins = diffMinutes % 60;
    formatted = mins > 0 ? `${hours}h ${mins}m idle` : `${hours}h idle`;
  } else {
    const days = Math.floor(diffMinutes / 1440);
    const hours = Math.floor((diffMinutes % 1440) / 60);
    formatted = hours > 0 ? `${days}d ${hours}h idle` : `${days}d idle`;
  }

  return { idleTimeMinutes: diffMinutes, idleTimeFormatted: formatted };
}

module.exports = { computeIdleTime };
