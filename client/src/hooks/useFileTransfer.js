/**
 * useFileTransfer Hook
 * 
 * Handles chunked file sending and receiving over a WebRTC data channel.
 * Includes progress tracking, speed calculation, backpressure handling,
 * and SHA-256 integrity verification.
 */

import { useState, useRef, useCallback, useEffect } from 'react';
import { CHUNK_SIZE, TRANSFER_STATES } from '@/lib/constants';
import { calculateFileHash } from '@/lib/crypto';

export function useFileTransfer(dataChannelRef, onDataChannelOpenRef, onDataChannelMessageRef, onDataChannelCloseRef) {
  const [transferState, setTransferState] = useState(TRANSFER_STATES.IDLE);
  const [progress, setProgress] = useState(0);          // 0-100
  const [transferSpeed, setTransferSpeed] = useState(0); // bytes per second
  const [bytesTransferred, setBytesTransferred] = useState(0);
  const [totalBytes, setTotalBytes] = useState(0);
  const [eta, setEta] = useState(null);

  // Download state — stored so a user-gesture button click can trigger it
  const [downloadReady, setDownloadReady] = useState(false);
  const downloadBlobRef = useRef(null);
  const downloadFileNameRef = useRef('download');

  // Receiver state
  const receivedChunksRef = useRef([]);
  const receivedBytesRef = useRef(0);
  const fileMetaRef = useRef(null);

  // Sender tracking
  const senderBytesRef = useRef(0);

  // Speed calculation
  const speedIntervalRef = useRef(null);
  const lastBytesRef = useRef(0);
  const lastTimeRef = useRef(Date.now());

  /**
   * Start speed tracking interval.
   * @param {'sender'|'receiver'} role
   */
  const startSpeedTracking = useCallback((role = 'receiver') => {
    stopSpeedTracking();
    lastBytesRef.current = 0;
    lastTimeRef.current = Date.now();

    speedIntervalRef.current = setInterval(() => {
      const now = Date.now();
      const elapsed = (now - lastTimeRef.current) / 1000;
      const currentBytes = role === 'sender'
        ? senderBytesRef.current
        : receivedBytesRef.current;
      const bytesDelta = currentBytes - lastBytesRef.current;

      if (elapsed > 0) {
        const speed = bytesDelta / elapsed;
        setTransferSpeed(speed);

        // Calculate ETA
        const totalSize = fileMetaRef.current?.fileSize || totalBytes || 0;
        const remaining = totalSize - currentBytes;
        if (speed > 0) {
          setEta(remaining / speed);
        }
      }

      lastBytesRef.current = currentBytes;
      lastTimeRef.current = now;
    }, 500);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * Stop speed tracking.
   */
  const stopSpeedTracking = useCallback(() => {
    if (speedIntervalRef.current) {
      clearInterval(speedIntervalRef.current);
      speedIntervalRef.current = null;
    }
  }, []);

  /**
   * SENDER: Send a file over the data channel in chunks.
   * Uses backpressure management to avoid overwhelming the data channel buffer.
   * @param {File} file - File to send
   */
  const sendFile = useCallback(async (file) => {
    const channel = dataChannelRef.current;
    if (!channel || channel.readyState !== 'open') {
      console.error('[transfer] Data channel not open');
      return;
    }

    setTransferState(TRANSFER_STATES.TRANSFERRING);
    setTotalBytes(file.size);
    setBytesTransferred(0);
    setProgress(0);
    senderBytesRef.current = 0;

    // Calculate SHA-256 hash of the original file
    console.log('[transfer] Computing file hash...');
    const fileHash = await calculateFileHash(file);
    console.log('[transfer] File hash:', fileHash.substring(0, 16) + '...');

    const totalChunks = Math.ceil(file.size / CHUNK_SIZE);

    // Send metadata first as JSON string
    const metadata = JSON.stringify({
      type: 'metadata',
      fileName: file.name,
      fileSize: file.size,
      fileType: file.type,
      hash: fileHash,
      totalChunks,
    });
    channel.send(metadata);

    // Start speed tracking
    fileMetaRef.current = { fileSize: file.size };
    startSpeedTracking('sender');

    // Send file in chunks with backpressure management
    let offset = 0;

    const sendNextChunk = async () => {
      while (offset < file.size) {
        // Backpressure: pause if buffer is too full (> 1MB)
        if (channel.bufferedAmount > 1024 * 1024) {
          setTimeout(sendNextChunk, 50);
          return;
        }

        // Check channel is still open
        if (channel.readyState !== 'open') {
          console.warn('[transfer] Channel closed mid-transfer at offset', offset);
          stopSpeedTracking();
          return;
        }

        const end = Math.min(offset + CHUNK_SIZE, file.size);
        const chunkBlob = file.slice(offset, end);
        const buffer = await chunkBlob.arrayBuffer();

        channel.send(buffer);

        offset += buffer.byteLength;
        senderBytesRef.current = Math.min(offset, file.size);
        const sent = senderBytesRef.current;
        setBytesTransferred(sent);
        setProgress(Math.round((sent / file.size) * 100));
      }

      // Wait for buffer to drain before sending completion signal
      const waitForDrain = () => {
        if (channel.readyState !== 'open') return;
        if (channel.bufferedAmount > 0) {
          setTimeout(waitForDrain, 50);
          return;
        }
        channel.send(JSON.stringify({ type: 'transfer-complete' }));
        stopSpeedTracking();
        setTransferState(TRANSFER_STATES.COMPLETE);
        setProgress(100);
        console.log(`[transfer] ✅ File sent: ${file.name} (${totalChunks} chunks)`);
      };
      setTimeout(waitForDrain, 100);
    };

    sendNextChunk();
  }, [dataChannelRef, startSpeedTracking, stopSpeedTracking]);

  /**
   * Set up receiver-side data channel handlers.
   */
  useEffect(() => {
    // Handler: data channel opens
    onDataChannelOpenRef.current = () => {
      console.log('[transfer] Data channel ready for receiving');
      receivedChunksRef.current = [];
      receivedBytesRef.current = 0;
    };

    // Handler: incoming data (metadata JSON or binary chunk)
    onDataChannelMessageRef.current = async (data) => {
      if (typeof data === 'string') {
        try {
          const msg = JSON.parse(data);

          if (msg.type === 'metadata') {
            console.log('[transfer] Received metadata:', msg.fileName, msg.fileSize);
            fileMetaRef.current = msg;
            setTotalBytes(msg.fileSize);
            setTransferState(TRANSFER_STATES.TRANSFERRING);
            receivedChunksRef.current = [];
            receivedBytesRef.current = 0;
            startSpeedTracking('receiver');
          }

          if (msg.type === 'transfer-complete') {
            console.log('[transfer] Transfer complete signal received');
            stopSpeedTracking();
            setTransferState(TRANSFER_STATES.VERIFYING);

            // Reassemble and verify
            const blob = new Blob(receivedChunksRef.current);
            console.log('[transfer] Reassembled blob size:', blob.size);
            console.log('[transfer] Expected size:', fileMetaRef.current.fileSize);

            const hash = await calculateFileHash(blob);
            console.log('[transfer] Computed hash:', hash.substring(0, 16) + '...');
            console.log('[transfer] Expected hash:', fileMetaRef.current.hash.substring(0, 16) + '...');

            if (hash === fileMetaRef.current.hash) {
              console.log('[transfer] ✅ SHA-256 hash verified!');
              setTransferState(TRANSFER_STATES.COMPLETE);
              setProgress(100);

              // Store blob for the "Save File" button (needed for Chrome)
              const meta = fileMetaRef.current;
              const mimeType = meta.fileType || 'application/octet-stream';
              const fileName = meta.fileName || 'download';
              downloadBlobRef.current = new Blob(receivedChunksRef.current, { type: mimeType });
              downloadFileNameRef.current = fileName;
              setDownloadReady(true);

              // Also attempt auto-download (works with correct filename in Edge/Firefox/Safari;
              // Chrome will use UUID name — user can re-download via the "Save File" button)
              const url = window.URL.createObjectURL(downloadBlobRef.current);
              const a = document.createElement('a');
              a.style.display = 'none';
              a.href = url;
              a.setAttribute('download', fileName);
              document.body.appendChild(a);
              a.click();
              setTimeout(() => {
                if (a.parentNode) a.parentNode.removeChild(a);
                window.URL.revokeObjectURL(url);
              }, 10000);

              console.log('[transfer] ✅ Auto-download attempted + Save button ready:', fileName);
            } else {
              console.error('[transfer] ❌ Hash mismatch!');
              console.error('[transfer] Expected:', fileMetaRef.current.hash);
              console.error('[transfer] Got:     ', hash);
              setTransferState(TRANSFER_STATES.ERROR);
            }
          }
        } catch (e) {
          // Not JSON, ignore
        }
      } else {
        // Binary chunk (ArrayBuffer)
        receivedChunksRef.current.push(data);
        receivedBytesRef.current += data.byteLength;
        setBytesTransferred(receivedBytesRef.current);

        const total = fileMetaRef.current?.fileSize || 1;
        setProgress(Math.round((receivedBytesRef.current / total) * 100));
      }
    };

    // Handler: data channel closed
    onDataChannelCloseRef.current = () => {
      stopSpeedTracking();
      console.log('[transfer] Data channel closed');
    };
  }, [onDataChannelOpenRef, onDataChannelMessageRef, onDataChannelCloseRef, startSpeedTracking, stopSpeedTracking]);

  // Cleanup on unmount
  useEffect(() => {
    return () => stopSpeedTracking();
  }, [stopSpeedTracking]);

  /**
   * Download the received file — must be called from a user gesture (button click)
   * so Chrome respects the 'download' attribute and uses the correct filename.
   */
  const downloadFile = useCallback(async () => {
    const blob = downloadBlobRef.current;
    const fileName = downloadFileNameRef.current;
    if (!blob) {
      console.warn('[transfer] No file to download');
      return;
    }

    // 1) Try the File System Access API (Chrome 86+, Edge 86+)
    //    This shows a native "Save As" dialog — Chrome can't strip the filename.
    if (window.showSaveFilePicker) {
      try {
        // Extract file extension for the file type filter
        const ext = fileName.includes('.') ? '.' + fileName.split('.').pop() : '';
        const handle = await window.showSaveFilePicker({
          suggestedName: fileName,
          types: ext ? [{
            description: 'File',
            accept: { [blob.type || 'application/octet-stream']: [ext] },
          }] : undefined,
        });
        const writable = await handle.createWritable();
        await writable.write(blob);
        await writable.close();
        console.log('[transfer] File saved via File System Access API:', fileName);
        return;
      } catch (err) {
        if (err.name === 'AbortError') return; // User cancelled the dialog
        console.warn('[transfer] showSaveFilePicker failed, falling back:', err.message);
        // Fall through to legacy approach
      }
    }

    // 2) Fallback: classic <a download> click (works in Edge, Firefox, Safari)
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.setAttribute('download', fileName);
    document.body.appendChild(a);
    a.click();

    setTimeout(() => {
      if (a.parentNode) a.parentNode.removeChild(a);
      window.URL.revokeObjectURL(url);
    }, 10000);

    console.log('[transfer] Download triggered (fallback):', fileName);
  }, []);

  return {
    transferState,
    progress,
    transferSpeed,
    bytesTransferred,
    totalBytes,
    eta,
    sendFile,
    downloadReady,
    downloadFile,
    fileMeta: fileMetaRef.current,
  };
}
