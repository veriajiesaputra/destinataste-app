import { getOpenStatus } from './openHours';

/**
 * Status gabungan untuk kartu: status pengelola (tutup/waspada) mengalahkan jam buka.
 */
export function getCombinedStatus(item, realtime, now) {
  const adminStatus = realtime?.visitStatus || item.visitStatus || item.visit_status || 'buka';
  if (adminStatus === 'tutup') {
    return { tone: 'rose', icon: '🚫', label: 'Tutup Sementara', detail: realtime?.conditionNote || item.conditionNote || '' };
  }
  const hours = getOpenStatus(item.openHours || item.open_hours, now);
  if (hours.known && !hours.isOpen) {
    return { tone: 'slate', icon: '🌙', label: hours.label, detail: hours.detail };
  }
  if (adminStatus === 'waspada') {
    return { tone: 'amber', icon: '⚠️', label: 'Buka • Waspada', detail: realtime?.conditionNote || item.conditionNote || '' };
  }
  if (hours.known) {
    return { tone: 'emerald', icon: '🟢', label: hours.label, detail: hours.detail };
  }
  return { tone: 'emerald', icon: '✅', label: 'Buka', detail: '' };
}

