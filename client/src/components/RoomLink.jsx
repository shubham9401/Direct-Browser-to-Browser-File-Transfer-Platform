/**
 * RoomLink Component
 * 
 * Displays the shareable room URL with a one-click copy button
 * and animated feedback.
 */

import { useState, useCallback } from 'react';

function RoomLink({ roomId }) {
  const [copied, setCopied] = useState(false);

  const shareUrl = `${window.location.origin}/receive/${roomId}`;

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      // Fallback: select the text
      const input = document.getElementById('room-link-input');
      if (input) {
        input.select();
        document.execCommand('copy');
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }
    }
  }, [shareUrl]);

  return (
    <div className="room-link" id="room-link">
      <div className="room-link__label">Share this link</div>
      <div className="room-link__container">
        <input
          type="text"
          className="room-link__url"
          value={shareUrl}
          readOnly
          id="room-link-input"
        />
        <button
          className={`room-link__copy-btn ${copied ? 'room-link__copy-btn--copied' : ''}`}
          onClick={handleCopy}
          id="copy-link-btn"
        >
          {copied ? '✓ Copied!' : '📋 Copy Link'}
        </button>
      </div>
    </div>
  );
}

export default RoomLink;
