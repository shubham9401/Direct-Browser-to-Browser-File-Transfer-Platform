/**
 * Crypto Module
 * 
 * AES-GCM encryption/decryption and SHA-256 hashing utilities
 * using the native Web Crypto API. Implements zero-knowledge
 * encryption where the key is passed via URL hash fragment
 * and never reaches the server.
 */

/**
 * Calculate SHA-256 hash of a file, blob, or ArrayBuffer.
 * @param {File|Blob|ArrayBuffer} data
 * @returns {Promise<string>} Hex-encoded hash
 */
export async function calculateFileHash(data) {
  let buffer;
  if (data instanceof ArrayBuffer) {
    buffer = data;
  } else {
    buffer = await data.arrayBuffer();
  }
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Calculate SHA-256 hash of a single chunk (ArrayBuffer).
 * @param {ArrayBuffer} chunk
 * @returns {Promise<string>} Hex-encoded hash
 */
export async function calculateChunkHash(chunk) {
  const hashBuffer = await crypto.subtle.digest('SHA-256', chunk);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Generate a random AES-GCM 256-bit encryption key.
 * @returns {Promise<CryptoKey>}
 */
export async function generateEncryptionKey() {
  return await crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true, // extractable — needed to export to base64 for URL hash
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypt a chunk using AES-GCM with a unique IV per chunk.
 * The chunk index is used as associated data to prevent reordering attacks.
 * 
 * @param {CryptoKey} key - AES-GCM key
 * @param {ArrayBuffer} chunk - Raw data to encrypt
 * @param {number} chunkIndex - Index of this chunk (used as additional data)
 * @returns {Promise<ArrayBuffer>} IV (12 bytes) + ciphertext concatenated
 */
export async function encryptChunk(key, chunk, chunkIndex) {
  // Generate a random 12-byte IV for this chunk
  const iv = crypto.getRandomValues(new Uint8Array(12));

  // Use chunk index as additional authenticated data (prevents reordering)
  const additionalData = new TextEncoder().encode(String(chunkIndex));

  const ciphertext = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
      additionalData,
      tagLength: 128, // 128-bit authentication tag
    },
    key,
    chunk
  );

  // Prepend IV to ciphertext: [IV (12 bytes) | ciphertext + auth tag]
  const result = new Uint8Array(iv.byteLength + ciphertext.byteLength);
  result.set(iv, 0);
  result.set(new Uint8Array(ciphertext), iv.byteLength);

  return result.buffer;
}

/**
 * Decrypt a chunk using AES-GCM.
 * Expects the input format: [IV (12 bytes) | ciphertext + auth tag]
 * 
 * @param {CryptoKey} key - AES-GCM key
 * @param {ArrayBuffer} encryptedData - IV + ciphertext
 * @param {number} chunkIndex - Index of this chunk (must match encryption)
 * @returns {Promise<ArrayBuffer>} Decrypted data
 */
export async function decryptChunk(key, encryptedData, chunkIndex) {
  const dataView = new Uint8Array(encryptedData);

  // Extract IV (first 12 bytes)
  const iv = dataView.slice(0, 12);
  const ciphertext = dataView.slice(12);

  // Additional data must match what was used during encryption
  const additionalData = new TextEncoder().encode(String(chunkIndex));

  return await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv,
      additionalData,
      tagLength: 128,
    },
    key,
    ciphertext
  );
}

/**
 * Export a CryptoKey to a base64url string for embedding in URL hash.
 * @param {CryptoKey} key
 * @returns {Promise<string>} Base64url-encoded key
 */
export async function keyToBase64(key) {
  const rawKey = await crypto.subtle.exportKey('raw', key);
  const bytes = new Uint8Array(rawKey);
  // Convert to base64url (URL-safe, no padding)
  let base64 = btoa(String.fromCharCode(...bytes));
  base64 = base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return base64;
}

/**
 * Import a CryptoKey from a base64url string.
 * @param {string} base64 - Base64url-encoded key
 * @returns {Promise<CryptoKey>}
 */
export async function base64ToKey(base64) {
  // Convert from base64url to standard base64
  let standardBase64 = base64.replace(/-/g, '+').replace(/_/g, '/');
  // Add padding if needed
  while (standardBase64.length % 4 !== 0) {
    standardBase64 += '=';
  }

  const rawKey = Uint8Array.from(atob(standardBase64), c => c.charCodeAt(0));

  return await crypto.subtle.importKey(
    'raw',
    rawKey,
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
}

/**
 * Extract the encryption key from the current URL hash fragment.
 * Expected format: #key=<base64url-encoded-key>
 * @returns {string|null} Base64url key string, or null if not found
 */
export function getKeyFromHash() {
  const hash = window.location.hash;
  if (!hash) return null;

  const params = new URLSearchParams(hash.substring(1));
  return params.get('key') || null;
}
