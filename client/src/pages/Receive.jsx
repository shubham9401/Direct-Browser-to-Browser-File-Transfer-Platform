/**
 * Receive Page
 * 
 * Receiver's view. Joins the room by URL param, waits for WebRTC connection,
 * receives file chunks, verifies integrity via SHA-256, and auto-downloads.
 */

import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import TransferProgress from '@/components/TransferProgress';
import ConnectionStatus from '@/components/ConnectionStatus';
import { useToast } from '@/components/Toast';
import { useSignaling } from '@/hooks/useSignaling';
import { useWebRTC } from '@/hooks/useWebRTC';
import { useFileTransfer } from '@/hooks/useFileTransfer';
import { formatFileSize, TRANSFER_STATES, CONNECTION_STATES } from '@/lib/constants';

function Receive() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [fileMeta, setFileMeta] = useState(null);
  const [joinError, setJoinError] = useState(null);
  const joinedRef = useRef(false);
  const toastFiredRef = useRef({});



  // Hooks — pass roomId so sendSignal targets the correct room
  const { joinRoom, peerDisconnected, sendSignal, setOnSignal } = useSignaling(roomId);
  const {
    connectionState,
    dataChannel,
    onDataChannelOpenRef,
    onDataChannelMessageRef,
    onDataChannelCloseRef,
  } = useWebRTC(sendSignal, setOnSignal);

  const {
    transferState,
    progress,
    transferSpeed,
    bytesTransferred,
    totalBytes,
    eta,
    downloadReady,
    downloadFile,
  } = useFileTransfer(dataChannel, onDataChannelOpenRef, onDataChannelMessageRef, onDataChannelCloseRef);

  // Join the room on mount
  useEffect(() => {
    if (joinedRef.current) return;
    joinedRef.current = true;

    const doJoin = async () => {
      try {
        const meta = await joinRoom(roomId);
        setFileMeta(meta);
        console.log('[receive] Joined room:', roomId, meta);
        addToast('Connected to room! Waiting for sender...', 'info');
      } catch (err) {
        console.error('[receive] Failed to join room:', err);
        setJoinError(err.message || 'Room not found or already full.');
      }
    };

    doJoin();
  }, [roomId, joinRoom, addToast]);

  // Toast for connection state changes
  useEffect(() => {
    if ((connectionState === CONNECTION_STATES.CONNECTED || connectionState === 'connected') && !toastFiredRef.current.connected) {
      addToast('Secure connection established!', 'success');
      toastFiredRef.current.connected = true;
    }
  }, [connectionState, addToast]);

  // Toast for transfer state
  useEffect(() => {
    if (transferState === TRANSFER_STATES.COMPLETE && !toastFiredRef.current.complete) {
      addToast('File downloaded and verified! ✅', 'success', 8000);
      toastFiredRef.current.complete = true;
    }
    if (transferState === TRANSFER_STATES.ERROR && !toastFiredRef.current.error) {
      addToast('Transfer failed — integrity check did not pass.', 'error', 8000);
      toastFiredRef.current.error = true;
    }
  }, [transferState, addToast]);

  // Toast for sender disconnect
  useEffect(() => {
    if (peerDisconnected && !toastFiredRef.current.disconnected) {
      addToast('Sender disconnected. Transfer cannot continue.', 'warning');
      toastFiredRef.current.disconnected = true;
    }
  }, [peerDisconnected, addToast]);

  // Join error
  if (joinError) {
    return (
      <main className="page" id="receive-page">
        <div className="page__content">
          <div className="glass-card">
            <div className="error-state">
              <div className="error-state__icon">😕</div>
              <div className="error-state__title">Cannot Join Room</div>
              <div className="error-state__text">{joinError}</div>
              <button className="btn-primary" onClick={() => navigate('/')} id="go-home-btn">
                ← Go Home
              </button>
            </div>
          </div>
        </div>
      </main>
    );
  }

  const getStatusMessage = () => {
    if (transferState === TRANSFER_STATES.COMPLETE) return '✅ Download complete!';
    if (transferState === TRANSFER_STATES.VERIFYING) return '🔍 Verifying file integrity (SHA-256)...';
    if (transferState === TRANSFER_STATES.ERROR) return '❌ Transfer failed — integrity check failed';
    if (transferState === TRANSFER_STATES.TRANSFERRING) return '📥 Receiving file...';
    if (connectionState === CONNECTION_STATES.CONNECTED || connectionState === 'connected') return '🤝 Connected! Waiting for transfer...';
    if (connectionState === CONNECTION_STATES.CONNECTING || connectionState === 'connecting') return '🔗 Establishing secure connection...';
    if (peerDisconnected) return '⚠️ Sender disconnected';
    return '⏳ Connecting to sender...';
  };

  return (
    <main className="page" id="receive-page">
      <div className="page__content">
        {/* Header */}
        <div className="receive-page__header">
          <h1 className="receive-page__title">📥 Receiving File</h1>
          <p className="receive-page__subtitle">{getStatusMessage()}</p>
        </div>

        {/* Connection Status */}
        <ConnectionStatus state={connectionState} />



        {/* File Info */}
        {fileMeta && (
          <div className="file-info">
            <div className="file-info__icon">📄</div>
            <div className="file-info__details">
              <div className="file-info__name">{fileMeta.fileName}</div>
              <div className="file-info__meta">
                {formatFileSize(fileMeta.fileSize)}
              </div>
            </div>
          </div>
        )}

        {/* Connecting State */}
        {transferState === TRANSFER_STATES.IDLE && !peerDisconnected && !joinError && (
          <div className="glass-card" style={{ textAlign: 'center' }}>
            <div className="waiting-peer">
              <div className="waiting-peer__dots">
                <div className="waiting-peer__dot" />
                <div className="waiting-peer__dot" />
                <div className="waiting-peer__dot" />
              </div>
              <div className="waiting-peer__text">
                Establishing a secure peer-to-peer connection...
                <br />
                <span style={{ fontSize: '0.8rem', color: 'var(--text-tertiary)', marginTop: '8px', display: 'block' }}>
                  The file will transfer directly from the sender's browser to yours.
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Transfer Progress */}
        {(transferState === TRANSFER_STATES.TRANSFERRING ||
          transferState === TRANSFER_STATES.VERIFYING) && (
          <div className="glass-card glass-card--glow">
            <TransferProgress
              transferState={transferState}
              progress={progress}
              bytesTransferred={bytesTransferred}
              totalBytes={totalBytes}
              transferSpeed={transferSpeed}
              eta={eta}
              label={transferState === TRANSFER_STATES.VERIFYING ? 'Verifying SHA-256...' : 'Receiving...'}
            />
          </div>
        )}

        {/* Transfer Complete */}
        {transferState === TRANSFER_STATES.COMPLETE && (
          <div className="glass-card" style={{ borderColor: 'rgba(16, 185, 129, 0.2)' }}>
            <div className="receive-page__complete">
              <div className="receive-page__complete-icon">🎉</div>
              <div className="receive-page__complete-title">File Received Successfully!</div>
              <div className="receive-page__complete-text">
                SHA-256 integrity verified ✓
                <br />
                Your file is safe and complete. Click below to save it.
              </div>
            </div>
            <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', marginTop: '16px', flexWrap: 'wrap' }}>
              {downloadReady && (
                <button
                  className="btn-primary"
                  onClick={downloadFile}
                  id="save-file-btn"
                  style={{ fontSize: '1.1rem', padding: '16px 36px' }}
                >
                  💾 Save File
                </button>
              )}
              <button
                className="btn-primary"
                onClick={() => navigate('/')}
                id="receive-another-btn"
                style={{ background: 'var(--bg-tertiary)', border: '1px solid var(--bg-glass-border)' }}
              >
                Receive Another
              </button>
            </div>
          </div>
        )}

        {/* Transfer Error */}
        {transferState === TRANSFER_STATES.ERROR && (
          <div className="glass-card" style={{ borderColor: 'rgba(239, 68, 68, 0.2)' }}>
            <div className="error-state">
              <div className="error-state__icon">❌</div>
              <div className="error-state__title">Integrity Check Failed</div>
              <div className="error-state__text">
                The file's SHA-256 hash does not match. The file may be corrupted
                or decryption failed. Please ask the sender to try again.
              </div>
              <button className="btn-primary" onClick={() => navigate('/')} id="try-again-btn">
                ← Go Home
              </button>
            </div>
          </div>
        )}

        {/* Sender Disconnected */}
        {peerDisconnected && transferState !== TRANSFER_STATES.COMPLETE && transferState !== TRANSFER_STATES.ERROR && (
          <div className="glass-card" style={{ borderColor: 'rgba(239, 68, 68, 0.2)' }}>
            <div className="error-state">
              <div className="error-state__icon">⚠️</div>
              <div className="error-state__title">Sender Disconnected</div>
              <div className="error-state__text">
                The sender closed their browser or lost connection. 
                The transfer cannot continue without the sender.
              </div>
              <button className="btn-primary" onClick={() => navigate('/')} id="go-home-disconnect-btn">
                ← Go Home
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

export default Receive;
