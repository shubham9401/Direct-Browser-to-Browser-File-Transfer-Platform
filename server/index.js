/**
 * P2P Web Share — Signaling Server
 * 
 * A lightweight Express + Socket.io server that coordinates the initial
 * WebRTC handshake between sender and receiver. It never reads, processes,
 * or stores any file data.
 * 
 * Events:
 *   create-room   → Sender creates a room, gets a unique room ID
 *   join-room     → Receiver joins a room by ID
 *   signal        → Relays SDP offers/answers and ICE candidates
 *   disconnect    → Cleans up rooms and notifies the remaining peer
 */

require('dotenv').config();
const express = require('express');
const { createServer } = require('http');
const { Server } = require('socket.io');
const { nanoid } = require('nanoid');
const { createRoom, joinRoom, removeRoom, getRoom, findRoomBySocket } = require('./rooms');

const app = express();
const httpServer = createServer(app);

const PORT = process.env.PORT || 3001;
const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:5173';

// Socket.io server with CORS
const io = new Server(httpServer, {
  cors: {
    origin: CORS_ORIGIN,
    methods: ['GET', 'POST'],
  },
});

// Health check endpoint
app.get('/', (req, res) => {
  res.json({
    status: 'ok',
    service: 'P2P Web Share Signaling Server',
    timestamp: new Date().toISOString(),
  });
});

// ─── Socket.io Connection Handler ────────────────────────────────────────────

io.on('connection', (socket) => {
  console.log(`[io] Client connected: ${socket.id}`);

  // ── Create Room ──────────────────────────────────────────────────────────
  socket.on('create-room', (fileMeta, callback) => {
    const roomId = nanoid(10); // Short, URL-safe ID
    const room = createRoom(roomId, socket.id, fileMeta);

    // Join the Socket.io room for targeted messaging
    socket.join(roomId);

    if (typeof callback === 'function') {
      callback({ success: true, roomId });
    }
    console.log(`[io] Room created: ${roomId} | File: ${room.fileName} (${room.fileSize} bytes)`);
  });

  // ── Join Room ────────────────────────────────────────────────────────────
  socket.on('join-room', (roomId, callback) => {
    const room = joinRoom(roomId, socket.id);

    if (!room) {
      if (typeof callback === 'function') {
        callback({ success: false, error: 'Room not found or already full' });
      }
      return;
    }

    // Join the Socket.io room
    socket.join(roomId);

    if (typeof callback === 'function') {
      callback({
        success: true,
        fileName: room.fileName,
        fileSize: room.fileSize,
      });
    }

    // Notify the sender that a peer has joined
    socket.to(roomId).emit('peer-joined', {
      peerId: socket.id,
    });

    console.log(`[io] Peer joined room ${roomId}`);
  });

  // ── Signal Relay (SDP + ICE) ─────────────────────────────────────────────
  socket.on('signal', ({ roomId, data }) => {
    // Relay the signal to the other peer in the room
    socket.to(roomId).emit('signal', {
      peerId: socket.id,
      data,
    });
  });

  // ── Disconnect Handling ──────────────────────────────────────────────────
  socket.on('disconnect', (reason) => {
    console.log(`[io] Client disconnected: ${socket.id} (${reason})`);

    const result = findRoomBySocket(socket.id);
    if (!result) return;

    const { roomId, role, room } = result;

    // Notify the remaining peer
    socket.to(roomId).emit('peer-disconnected', {
      role,
      peerId: socket.id,
    });

    // If the sender left, destroy the room entirely
    // If the receiver left, keep the room so a new receiver can join
    if (role === 'sender') {
      removeRoom(roomId);
      console.log(`[io] Sender left — room ${roomId} destroyed`);
    } else {
      room.receiverId = null;
      console.log(`[io] Receiver left — room ${roomId} kept alive for re-join`);
    }
  });
});

// ─── Start Server ────────────────────────────────────────────────────────────

httpServer.listen(PORT, () => {
  console.log(`\n🚀 P2P Web Share Signaling Server`);
  console.log(`   Port: ${PORT}`);
  console.log(`   CORS: ${CORS_ORIGIN}`);
  console.log(`   Ready for connections!\n`);
});
