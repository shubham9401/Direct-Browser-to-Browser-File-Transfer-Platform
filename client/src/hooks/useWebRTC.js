/**
 * useWebRTC Hook
 * 
 * Manages RTCPeerConnection lifecycle — creating offers/answers,
 * exchanging ICE candidates, and establishing data channels.
 * 
 * Uses refs for sendSignal to prevent stale closure issues.
 */

import { useState, useRef, useCallback, useEffect } from 'react';
import { ICE_SERVERS, DATA_CHANNEL_LABEL, CONNECTION_STATES } from '@/lib/constants';

export function useWebRTC(sendSignal, setOnSignal) {
  const [connectionState, setConnectionState] = useState(CONNECTION_STATES.NEW);
  const peerConnectionRef = useRef(null);
  const dataChannelRef = useRef(null);

  // Keep sendSignal in a ref to avoid stale closures
  const sendSignalRef = useRef(sendSignal);
  useEffect(() => {
    sendSignalRef.current = sendSignal;
  }, [sendSignal]);

  // Callback refs for data channel events (set by useFileTransfer)
  const onDataChannelOpenRef = useRef(null);
  const onDataChannelMessageRef = useRef(null);
  const onDataChannelCloseRef = useRef(null);

  /**
   * Attach event handlers to a data channel.
   */
  const setupDataChannelHandlers = useCallback((channel) => {
    channel.binaryType = 'arraybuffer';

    channel.onopen = () => {
      console.log('[webrtc] Data channel open');
      if (onDataChannelOpenRef.current) onDataChannelOpenRef.current();
    };

    channel.onmessage = (event) => {
      if (onDataChannelMessageRef.current) onDataChannelMessageRef.current(event.data);
    };

    channel.onclose = () => {
      console.log('[webrtc] Data channel closed');
      if (onDataChannelCloseRef.current) onDataChannelCloseRef.current();
    };

    channel.onerror = (error) => {
      console.error('[webrtc] Data channel error:', error);
    };
  }, []);

  /**
   * Create a new RTCPeerConnection with ICE config and event handlers.
   */
  const createPeerConnection = useCallback(() => {
    // Close existing connection if any
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
    }

    const pc = new RTCPeerConnection(ICE_SERVERS);

    // Track connection state changes
    pc.onconnectionstatechange = () => {
      console.log('[webrtc] Connection state:', pc.connectionState);
      setConnectionState(pc.connectionState);
    };

    pc.oniceconnectionstatechange = () => {
      console.log('[webrtc] ICE connection state:', pc.iceConnectionState);
    };

    // Send ICE candidates to the remote peer via signaling (use ref!)
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        sendSignalRef.current({ type: 'ice-candidate', candidate: event.candidate });
      }
    };

    // Handle incoming data channel (receiver side)
    pc.ondatachannel = (event) => {
      console.log('[webrtc] Received data channel:', event.channel.label);
      const channel = event.channel;
      dataChannelRef.current = channel;
      setupDataChannelHandlers(channel);
    };

    peerConnectionRef.current = pc;
    return pc;
  }, [setupDataChannelHandlers]);

  /**
   * SENDER: Create a data channel and an SDP offer.
   * Called when the sender initiates the connection after a peer joins.
   */
  const createOffer = useCallback(async () => {
    const pc = createPeerConnection();

    // Create the data channel (sender creates it)
    const channel = pc.createDataChannel(DATA_CHANNEL_LABEL, {
      ordered: true, // Guarantee chunk order
    });
    dataChannelRef.current = channel;
    setupDataChannelHandlers(channel);

    // Create and set local SDP offer
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    // Send the offer to the receiver via signaling (use ref!)
    sendSignalRef.current({ type: 'offer', sdp: pc.localDescription });
    setConnectionState(CONNECTION_STATES.CONNECTING);

    console.log('[webrtc] Offer created and sent');
  }, [createPeerConnection, setupDataChannelHandlers]);

  /**
   * RECEIVER: Handle incoming signals (offer, answer, ICE candidates).
   * Set up via the signaling hook's onSignal callback.
   */
  useEffect(() => {
    setOnSignal(async (data) => {
      try {
        if (data.type === 'offer') {
          // Receiver: got an offer — create peer connection, set remote desc, create answer
          console.log('[webrtc] Received offer');
          const pc = createPeerConnection();
          await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));

          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);

          sendSignalRef.current({ type: 'answer', sdp: pc.localDescription });
          setConnectionState(CONNECTION_STATES.CONNECTING);
          console.log('[webrtc] Answer created and sent');
        } else if (data.type === 'answer') {
          // Sender: got an answer — set remote description
          console.log('[webrtc] Received answer');
          const pc = peerConnectionRef.current;
          if (pc) {
            await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
            console.log('[webrtc] Remote description set (answer)');
          }
        } else if (data.type === 'ice-candidate') {
          // Both: add incoming ICE candidate
          const pc = peerConnectionRef.current;
          if (pc && data.candidate) {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
            } catch (err) {
              // This can happen if ICE candidate arrives before remote description is set
              // Queue it for later
              console.warn('[webrtc] Failed to add ICE candidate (may be too early):', err.message);
            }
          }
        }
      } catch (err) {
        console.error('[webrtc] Error handling signal:', err);
      }
    });
  }, [setOnSignal, createPeerConnection]);

  /**
   * Clean up peer connection on unmount.
   */
  useEffect(() => {
    return () => {
      if (dataChannelRef.current) {
        dataChannelRef.current.close();
      }
      if (peerConnectionRef.current) {
        peerConnectionRef.current.close();
      }
    };
  }, []);

  return {
    connectionState,
    dataChannel: dataChannelRef,
    peerConnection: peerConnectionRef,
    createOffer,
    onDataChannelOpenRef,
    onDataChannelMessageRef,
    onDataChannelCloseRef,
  };
}
