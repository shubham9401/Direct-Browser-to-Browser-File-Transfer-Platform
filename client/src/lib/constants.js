/**
 * Application Constants
 */

// Chunk size for file transfer (64KB — optimal for WebRTC data channels)
export const CHUNK_SIZE = 64 * 1024;

// Maximum file size for MVP (50MB)
export const MAX_FILE_SIZE = 50 * 1024 * 1024;

// WebRTC Data Channel label
export const DATA_CHANNEL_LABEL = 'p2p-file-transfer';

// ICE Server configuration (STUN servers for NAT traversal)
export const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ],
};

// Connection states
export const CONNECTION_STATES = {
  NEW: 'new',
  CONNECTING: 'connecting',
  CONNECTED: 'connected',
  DISCONNECTED: 'disconnected',
  FAILED: 'failed',
  CLOSED: 'closed',
};

// Transfer states
export const TRANSFER_STATES = {
  IDLE: 'idle',
  WAITING: 'waiting',
  TRANSFERRING: 'transferring',
  VERIFYING: 'verifying',
  COMPLETE: 'complete',
  ERROR: 'error',
};

// Format file size to human-readable string
export function formatFileSize(bytes) {
  if (bytes === 0) return '0 B';
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${sizes[i]}`;
}

// Format transfer speed
export function formatSpeed(bytesPerSecond) {
  if (bytesPerSecond === 0) return '0 B/s';
  const sizes = ['B/s', 'KB/s', 'MB/s', 'GB/s'];
  const i = Math.floor(Math.log(bytesPerSecond) / Math.log(1024));
  return `${(bytesPerSecond / Math.pow(1024, i)).toFixed(1)} ${sizes[i]}`;
}

// Format remaining time
export function formatETA(seconds) {
  if (!seconds || seconds === Infinity) return '--:--';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
