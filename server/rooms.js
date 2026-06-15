/**
 * Room Management Module
 * 
 * In-memory store for active file-sharing rooms.
 * Each room has a sender, optional receiver, file metadata, and an auto-expiry timer.
 */

const ROOM_EXPIRY_MS = 30 * 60 * 1000; // 30 minutes

/** @type {Map<string, {senderId: string, receiverId: string|null, fileName: string, fileSize: number, createdAt: number, expiryTimer: NodeJS.Timeout}>} */
const rooms = new Map();

/**
 * Create a new room with the given ID and sender socket.
 * @param {string} roomId - Unique room identifier
 * @param {string} senderId - Socket ID of the sender
 * @param {object} fileMeta - { fileName, fileSize }
 * @returns {object} The created room object
 */
function createRoom(roomId, senderId, fileMeta = {}) {
  // Clear any existing room with same ID
  if (rooms.has(roomId)) {
    clearTimeout(rooms.get(roomId).expiryTimer);
    rooms.delete(roomId);
  }

  const room = {
    senderId,
    receiverId: null,
    fileName: fileMeta.fileName || 'unknown',
    fileSize: fileMeta.fileSize || 0,
    createdAt: Date.now(),
    expiryTimer: setTimeout(() => {
      rooms.delete(roomId);
      console.log(`[rooms] Room ${roomId} expired after ${ROOM_EXPIRY_MS / 60000} minutes`);
    }, ROOM_EXPIRY_MS),
  };

  rooms.set(roomId, room);
  console.log(`[rooms] Created room ${roomId} by sender ${senderId}`);
  return room;
}

/**
 * Join an existing room as the receiver.
 * @param {string} roomId - Room to join
 * @param {string} receiverId - Socket ID of the receiver
 * @returns {object|null} The room object, or null if not found / full
 */
function joinRoom(roomId, receiverId) {
  const room = rooms.get(roomId);
  if (!room) {
    console.log(`[rooms] Join failed — room ${roomId} not found`);
    return null;
  }
  if (room.receiverId) {
    console.log(`[rooms] Join failed — room ${roomId} already has a receiver`);
    return null;
  }
  room.receiverId = receiverId;
  console.log(`[rooms] Receiver ${receiverId} joined room ${roomId}`);
  return room;
}

/**
 * Remove a room entirely.
 * @param {string} roomId
 */
function removeRoom(roomId) {
  const room = rooms.get(roomId);
  if (room) {
    clearTimeout(room.expiryTimer);
    rooms.delete(roomId);
    console.log(`[rooms] Removed room ${roomId}`);
  }
}

/**
 * Get room by ID.
 * @param {string} roomId
 * @returns {object|null}
 */
function getRoom(roomId) {
  return rooms.get(roomId) || null;
}

/**
 * Find the room a socket belongs to (as sender or receiver).
 * @param {string} socketId
 * @returns {{ roomId: string, role: 'sender'|'receiver', room: object }|null}
 */
function findRoomBySocket(socketId) {
  for (const [roomId, room] of rooms) {
    if (room.senderId === socketId) return { roomId, role: 'sender', room };
    if (room.receiverId === socketId) return { roomId, role: 'receiver', room };
  }
  return null;
}

module.exports = {
  createRoom,
  joinRoom,
  removeRoom,
  getRoom,
  findRoomBySocket,
};
