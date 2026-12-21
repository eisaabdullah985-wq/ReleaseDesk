import { getStatusClass, getStatusLabel } from '../constants/releaseStatus.js';

export function StatusBadge({ status }) {
  return <span className={getStatusClass(status)}>{getStatusLabel(status)}</span>;
}
