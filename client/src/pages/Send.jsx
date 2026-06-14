/**
 * Send Page
 * 
 * Sender's room view. Shows the shareable link, file info,
 * waits for a peer to join, then initiates WebRTC handshake
 * and begins file transfer with progress tracking.
 */

import { useState, useEffect, useRef } from 'react';
import { useParams, useLocation, useNavigate } from 'react-router-dom';
import RoomLink from '@/components/RoomLink';
import TransferProgress from '@/components/TransferProgress';
import ConnectionStatus from '@/components/ConnectionStatus';
import { useToast } from '@/components/Toast';
import { useSignaling } from '@/hooks/useSignaling';
import { useWebRTC } from '@/hooks/useWebRTC';
import { useFileTransfer } from '@/hooks/useFileTransfer';
import { formatFileSize, TRANSFER_STATES, CONNECTION_STATES } from '@/lib/constants';

function Send() {
  const { roomId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { addToast } = useToast();

  // Get file from navigation state
  const [file] = useState(location.state?.file || null);
  const transferStartedRef = useRef(false);
  const offerCreatedRef = useRef(false);
  const toastFiredRef = useRef({});

  // Pass roomId from URL params so the hook knows which room we're in
  const { peerJoined, peerDisconnected, sendSignal, setOnSignal } = useSignaling(roomId);
  const {
    connectionState,
    dataChannel,
    createOffer,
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
    sendFile,
  } = useFileTransfer(dataChannel, onDataChannelOpenRef, onDataChannelMessageRef, onDataChannelCloseRef);

  // When peer joins, create the WebRTC offer
  useEffect(() => {
    if (peerJoined && file && !offerCreatedRef.current) {
      offerCreatedRef.current = true;
      console.log('[send] Peer joined — creating offer');
      createOffer();
      if (!toastFiredRef.current.peerJoined) {
        addToast('Peer connected! Starting transfer...', 'success');
        toastFiredRef.current.peerJoined = true;
      }
    }
  }, [peerJoined, file, createOffer, addToast]);

  // When data channel opens, start sending the file
  useEffect(() => {
    const prevOnOpen = onDataChannelOpenRef.current;
    onDataChannelOpenRef.current = () => {
      if (prevOnOpen) prevOnOpen();
      if (file && !transferStartedRef.current) {
        transferStartedRef.current = true;
        console.log('[send] Data channel open — starting file transfer');
        sendFile(file);
      }
    };
  }, [file, sendFile, onDataChannelOpenRef]);

  // Toast for peer disconnect
  useEffect(() => {
    if (peerDisconnected && !toastFiredRef.current.disconnected) {
      addToast('Peer disconnected. They can rejoin using the same link.', 'warning');
      toastFiredRef.current.disconnected = true;
    }
  }, [peerDisconnected, addToast]);

  // Toast for transfer complete
  useEffect(() => {
    if (transferState === TRANSFER_STATES.COMPLETE && !toastFiredRef.current.complete) {
      addToast('File sent and verified successfully!', 'success');
      toastFiredRef.current.complete = true;
    }
  }, [transferState, addToast]);



  // If no file, show error
  if (!file) {
    return (
      <main className="page" id="send-page">
        <div className="page__content">
          <div className="glass-card">
            <div className="error-state">
              <div className="error-state__icon">📂</div>
              <div className="error-state__title">No file selected</div>
              <div className="error-state__text">
                Go back to the home page to select a file to share.
              </div>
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
    if (transferState === TRANSFER_STATES.COMPLETE) return '✅ Transfer complete!';
    if (transferState === TRANSFER_STATES.ERROR) return '❌ Transfer failed';
    if (transferState === TRANSFER_STATES.TRANSFERRING) return '📤 Sending file...';
    if (connectionState === CONNECTION_STATES.CONNECTED || connectionState === 'connected') return '🤝 Connected! Starting transfer...';
    if (connectionState === CONNECTION_STATES.CONNECTING || connectionState === 'connecting') return '🔗 Establishing connection...';
    if (peerJoined) return '🤝 Peer joined! Setting up connection...';
    if (peerDisconnected) return '⚠️ Peer disconnected';
    return '⏳ Waiting for someone to open the link...';
  };

  return (
    <main className="page" id="send-page">
      <div className="page__content">
        {/* Header */}
        <div className="send-page__header">
          <h1 className="send-page__title">📤 Sharing File</h1>
          <p className="send-page__subtitle">{getStatusMessage()}</p>
        </div>

        {/* Connection Status */}
        <ConnectionStatus state={connectionState} />

        {/* File Info */}
        <div className="file-info">
          <div className="file-info__icon">📄</div>
          <div className="file-info__details">
            <div className="file-info__name">{file.name}</div>
            <div className="file-info__meta">
              {formatFileSize(file.size)} · {file.type || 'Unknown type'}
            </div>
          </div>
        </div>

        {/* Room Link */}
        <RoomLink roomId={roomId} />

        {/* Waiting for peer */}
        {!peerJoined && !peerDisconnected && transferState === TRANSFER_STATES.IDLE && (
          <div className="glass-card" style={{ textAlign: 'center' }}>
            <div className="waiting-peer">
              <div className="waiting-peer__dots">
                <div className="waiting-peer__dot" />
                <div className="waiting-peer__dot" />
                <div className="waiting-peer__dot" />
              </div>
              <div className="waiting-peer__text">
                Share the link above. Your peer will connect directly to your browser.
                <br />
                <span style={{ fontSize: '0.8rem', color: 'var(--text-tertiary)', marginTop: '8px', display: 'block' }}>
                  🔒 Direct peer-to-peer transfer — your file never touches our servers.
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Transfer Progress */}
        {(transferState === TRANSFER_STATES.TRANSFERRING || transferState === TRANSFER_STATES.COMPLETE) && (
          <div className={`glass-card ${transferState === TRANSFER_STATES.TRANSFERRING ? 'glass-card--glow' : ''}`}>
            <TransferProgress
              transferState={transferState}
              progress={progress}
              bytesTransferred={bytesTransferred}
              totalBytes={totalBytes}
              transferSpeed={transferSpeed}
              eta={eta}
              label={transferState === TRANSFER_STATES.COMPLETE ? 'Sent & Verified' : 'Sending...'}
            />
          </div>
        )}

        {/* Disconnect Warning */}
        {peerDisconnected && transferState !== TRANSFER_STATES.COMPLETE && (
          <div className="glass-card" style={{ borderColor: 'rgba(239, 68, 68, 0.2)' }}>
            <div className="error-state">
              <div className="error-state__icon">⚠️</div>
              <div className="error-state__title">Peer Disconnected</div>
              <div className="error-state__text">
                The receiver has closed their browser or lost connection.
                They can rejoin using the same link — transfer will resume from where it left off.
              </div>
            </div>
          </div>
        )}

        {/* Transfer Complete */}
        {transferState === TRANSFER_STATES.COMPLETE && (
          <div className="glass-card" style={{ textAlign: 'center', borderColor: 'rgba(16, 185, 129, 0.2)' }}>
            <div className="receive-page__complete">
              <div className="receive-page__complete-icon">🎉</div>
              <div className="receive-page__complete-title">File Sent Successfully!</div>
              <div className="receive-page__complete-text">
                Your file has been transferred and verified by the receiver.
                <br />
                ✅ SHA-256 integrity check passed
              </div>
            </div>
            <button className="btn-primary" onClick={() => navigate('/')} style={{ marginTop: '16px' }} id="share-another-btn">
              Share Another File
            </button>
          </div>
        )}
      </div>
    </main>
  );
}

export default Send;
