/**
 * Navbar Component
 * 
 * Top navigation bar with brand logo, app title, and connection status indicator.
 */

import { Link } from 'react-router-dom';

function Navbar({ connectionState }) {
  const getStatusClass = () => {
    switch (connectionState) {
      case 'connected': return 'navbar__status-dot--connected';
      case 'connecting': return 'navbar__status-dot--connecting';
      case 'disconnected':
      case 'failed': return 'navbar__status-dot--disconnected';
      default: return '';
    }
  };

  const getStatusText = () => {
    switch (connectionState) {
      case 'connected': return 'Peer Connected';
      case 'connecting': return 'Connecting...';
      case 'disconnected': return 'Disconnected';
      case 'failed': return 'Connection Failed';
      default: return 'Ready';
    }
  };

  return (
    <nav className="navbar" id="navbar">
      <Link to="/" className="navbar__brand">
        <div className="navbar__logo">⚡</div>
        <span>
          P2P <span className="navbar__title-accent">WebShare</span>
        </span>
      </Link>

      <div className="navbar__status">
        <div className={`navbar__status-dot ${getStatusClass()}`} />
        <span>{getStatusText()}</span>
      </div>
    </nav>
  );
}

export default Navbar;
