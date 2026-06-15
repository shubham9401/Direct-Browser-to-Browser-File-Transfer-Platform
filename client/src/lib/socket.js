/**
 * Socket.io Client Singleton
 * 
 * Creates and exports a single Socket.io client instance
 * that connects to the signaling server.
 */

import { io } from 'socket.io-client';

const SIGNALING_URL = import.meta.env.VITE_SIGNALING_URL || 'http://localhost:3001';

const socket = io(SIGNALING_URL, {
  autoConnect: false, // Don't connect until explicitly needed
  reconnection: true,
  reconnectionAttempts: 5,
  reconnectionDelay: 1000,
  timeout: 10000,
});

export default socket;
