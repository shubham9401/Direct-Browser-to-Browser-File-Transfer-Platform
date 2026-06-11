/**
 * ConnectionStatus Component
 * 
 * Visual indicator showing the WebRTC connection state
 * with colored dots and descriptive text.
 */

import { CONNECTION_STATES } from '@/lib/constants';

function ConnectionStatus({ state }) {
  const getStatusClass = () => {
    switch (state) {
      case CONNECTION_STATES.CONNECTED:
      case 'connected':
        return 'connection-status--connected';
      case CONNECTION_STATES.CONNECTING:
      case 'connecting':
        return 'connection-status--connecting';
      case CONNECTION_STATES.DISCONNECTED:
      case 'disconnected':
        return 'connection-status--disconnected';
      case CONNECTION_STATES.FAILED:
      case 'failed':
        return 'connection-status--failed';
      default:
        return 'connection-status--new';
    }
  };

  const getStatusText = () => {
    switch (state) {
      case CONNECTION_STATES.CONNECTED:
      case 'connected':
        return 'Peer Connected';
      case CONNECTION_STATES.CONNECTING:
      case 'connecting':
        return 'Establishing Connection...';
      case CONNECTION_STATES.DISCONNECTED:
      case 'disconnected':
        return 'Peer Disconnected';
      case CONNECTION_STATES.FAILED:
      case 'failed':
        return 'Connection Failed';
      case CONNECTION_STATES.CLOSED:
      case 'closed':
        return 'Connection Closed';
      default:
        return 'Waiting for Peer';
    }
  };

  const getStatusEmoji = () => {
    switch (state) {
      case CONNECTION_STATES.CONNECTED:
      case 'connected':
        return '🟢';
      case CONNECTION_STATES.CONNECTING:
      case 'connecting':
        return '🟡';
      case CONNECTION_STATES.DISCONNECTED:
      case 'disconnected':
      case CONNECTION_STATES.FAILED:
      case 'failed':
        return '🔴';
      default:
        return '⚪';
    }
  };

  return (
    <div className={`connection-status ${getStatusClass()}`} id="connection-status">
      <span className="connection-status__dot" />
      <span>{getStatusText()}</span>
    </div>
  );
}

export default ConnectionStatus;
