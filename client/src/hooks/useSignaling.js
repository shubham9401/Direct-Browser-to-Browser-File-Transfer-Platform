/**
 * useSignaling Hook
 * 
 * Manages Socket.io connection to the signaling server.
 * Handles room creation, joining, and signal relay for WebRTC.
 * 
 * Uses a ref for roomId so that sendSignal always has the latest value,
 * even when the hook is re-instantiated across page navigations.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import socket from '@/lib/socket';

export function useSignaling(initialRoomId = null) {
  const [roomId, setRoomId] = useState(initialRoomId);
  const [peerJoined, setPeerJoined] = useState(false);
  const [peerDisconnected, setPeerDisconnected] = useState(false);
  const [error, setError] = useState(null);

  // Use a ref so sendSignal always has the latest roomId
  const roomIdRef = useRef(initialRoomId);

  // Signal handler ref — set by useWebRTC to receive signals
  const onSignalRef = useRef(null);

  // Keep ref in sync with state
  useEffect(() => {
    roomIdRef.current = roomId;
  }, [roomId]);

  // Connect socket on mount
  useEffect(() => {
    if (!socket.connected) {
      socket.connect();
    }

    // Listen for incoming signals (SDP/ICE from the other peer)
    const handleSignal = (payload) => {
      if (onSignalRef.current) {
        onSignalRef.current(payload.data);
      }
    };

    // Listen for peer joining the room
    const handlePeerJoined = (payload) => {
      console.log('[signaling] Peer joined:', payload.peerId);
      setPeerJoined(true);
      setPeerDisconnected(false);
    };

    // Listen for peer disconnecting
    const handlePeerDisconnected = (payload) => {
      console.log('[signaling] Peer disconnected:', payload.role);
      setPeerDisconnected(true);
      setPeerJoined(false);
    };

    socket.on('signal', handleSignal);
    socket.on('peer-joined', handlePeerJoined);
    socket.on('peer-disconnected', handlePeerDisconnected);

    return () => {
      socket.off('signal', handleSignal);
      socket.off('peer-joined', handlePeerJoined);
      socket.off('peer-disconnected', handlePeerDisconnected);
    };
  }, []);

  // If initialRoomId is provided (e.g. from URL params on Send/Receive page),
  // rejoin the socket room so we receive events for it
  useEffect(() => {
    if (initialRoomId && socket.connected) {
      roomIdRef.current = initialRoomId;
      setRoomId(initialRoomId);
    }
  }, [initialRoomId]);

  /**
   * Create a new room as the sender.
   * @param {object} fileMeta - { fileName, fileSize }
   * @returns {Promise<string>} roomId
   */
  const createRoom = useCallback((fileMeta) => {
    return new Promise((resolve, reject) => {
      socket.emit('create-room', fileMeta, (response) => {
        if (response.success) {
          setRoomId(response.roomId);
          roomIdRef.current = response.roomId;
          setError(null);
          resolve(response.roomId);
        } else {
          setError(response.error || 'Failed to create room');
          reject(new Error(response.error));
        }
      });
    });
  }, []);

  /**
   * Join an existing room as the receiver.
   * @param {string} targetRoomId - Room ID to join
   * @returns {Promise<object>} { fileName, fileSize }
   */
  const joinRoom = useCallback((targetRoomId) => {
    return new Promise((resolve, reject) => {
      socket.emit('join-room', targetRoomId, (response) => {
        if (response.success) {
          setRoomId(targetRoomId);
          roomIdRef.current = targetRoomId;
          setPeerJoined(true);
          setError(null);
          resolve({ fileName: response.fileName, fileSize: response.fileSize });
        } else {
          setError(response.error || 'Failed to join room');
          reject(new Error(response.error));
        }
      });
    });
  }, []);

  /**
   * Send a signal (SDP/ICE) to the other peer via the signaling server.
   * Uses ref instead of state to avoid stale closures across navigations.
   * @param {object} data - Signal data
   */
  const sendSignal = useCallback((data) => {
    const currentRoomId = roomIdRef.current;
    if (currentRoomId) {
      socket.emit('signal', { roomId: currentRoomId, data });
    } else {
      console.warn('[signaling] sendSignal called but roomId is null');
    }
  }, []);

  /**
   * Register a callback for incoming signals.
   * @param {function} handler - (signalData) => void
   */
  const setOnSignal = useCallback((handler) => {
    onSignalRef.current = handler;
  }, []);

  return {
    roomId,
    peerJoined,
    peerDisconnected,
    error,
    createRoom,
    joinRoom,
    sendSignal,
    setOnSignal,
  };
}
