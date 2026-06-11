/**
 * TransferProgress Component
 * 
 * Animated progress bar with real-time stats: percentage, bytes transferred,
 * transfer speed, and estimated time remaining.
 */

import { formatFileSize, formatSpeed, formatETA, TRANSFER_STATES } from '@/lib/constants';

function TransferProgress({
  transferState,
  progress,
  bytesTransferred,
  totalBytes,
  transferSpeed,
  eta,
  label,
}) {
  const isComplete = transferState === TRANSFER_STATES.COMPLETE;
  const isError = transferState === TRANSFER_STATES.ERROR;
  const isVerifying = transferState === TRANSFER_STATES.VERIFYING;

  const getBarClass = () => {
    if (isComplete) return 'transfer-progress__bar-fill transfer-progress__bar-fill--complete';
    if (isError) return 'transfer-progress__bar-fill transfer-progress__bar-fill--error';
    return 'transfer-progress__bar-fill';
  };

  const getLabel = () => {
    if (label) return label;
    if (isComplete) return 'Transfer Complete';
    if (isError) return 'Transfer Failed';
    if (isVerifying) return 'Verifying Integrity...';
    return 'Transferring...';
  };

  return (
    <div className="transfer-progress" id="transfer-progress">
      <div className="transfer-progress__header">
        <span className="transfer-progress__label">{getLabel()}</span>
        <span className="transfer-progress__percentage">{progress}%</span>
      </div>

      <div className="transfer-progress__bar-track">
        <div
          className={getBarClass()}
          style={{ width: `${Math.min(progress, 100)}%` }}
        />
      </div>

      <div className="transfer-progress__stats">
        <div className="transfer-progress__stat">
          <span className="transfer-progress__stat-label">Transferred</span>
          <span className="transfer-progress__stat-value">
            {formatFileSize(bytesTransferred)} / {formatFileSize(totalBytes)}
          </span>
        </div>
        <div className="transfer-progress__stat">
          <span className="transfer-progress__stat-label">Speed</span>
          <span className="transfer-progress__stat-value">
            {isComplete ? '—' : formatSpeed(transferSpeed)}
          </span>
        </div>
        <div className="transfer-progress__stat">
          <span className="transfer-progress__stat-label">ETA</span>
          <span className="transfer-progress__stat-value">
            {isComplete ? 'Done!' : formatETA(eta)}
          </span>
        </div>
      </div>
    </div>
  );
}

export default TransferProgress;
