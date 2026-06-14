/**
 * Home Page
 * 
 * Landing page with hero section, file drop zone, feature highlights,
 * and "How It Works" steps. When a file is selected, creates a room
 * and navigates to the Send page.
 */

import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import FileDropZone from '@/components/FileDropZone';
import { useSignaling } from '@/hooks/useSignaling';

function Home() {
  const navigate = useNavigate();
  const { createRoom } = useSignaling();
  const [isCreating, setIsCreating] = useState(false);

  const handleFileSelect = useCallback(async (file) => {
    if (!file || isCreating) return;

    setIsCreating(true);

    try {
      const roomId = await createRoom({
        fileName: file.name,
        fileSize: file.size,
      });

      // Navigate to Send page, passing the file via state
      navigate(`/send/${roomId}`, { state: { file } });
    } catch (err) {
      console.error('[home] Failed to create room:', err);
      setIsCreating(false);
    }
  }, [createRoom, navigate, isCreating]);

  return (
    <main className="page" id="home-page">
      <div className="page__content">
        {/* Hero Section */}
        <section className="hero">
          <div className="hero__badge">
            <span className="hero__badge-dot" />
            Peer-to-Peer · Direct Transfer
          </div>
          <h1 className="hero__title">
            Share files directly.
            <br />
            <span className="hero__title-gradient">No cloud. No limits.</span>
          </h1>
          <p className="hero__subtitle">
            Drop a file to instantly create a secure share link. 
            Your file transfers directly between browsers — 
            never touches our servers.
          </p>
        </section>

        {/* Drop Zone */}
        <FileDropZone
          onFileSelect={handleFileSelect}
          disabled={isCreating}
        />

        {isCreating && (
          <div className="creating-room">
            <div className="creating-room__spinner" />
            Creating share room...
          </div>
        )}

        {/* How It Works */}
        <div className="steps" id="how-it-works">
          <div className="steps__title">How It Works</div>
          <div className="steps__list">
            <div className="step">
              <div className="step__number">1</div>
              <div className="step__text">
                <strong>Drop a file</strong>
                Drag & drop or browse — any file type, up to 2 GB
              </div>
            </div>
            <div className="step">
              <div className="step__number">2</div>
              <div className="step__text">
                <strong>Share the link</strong>
                Send the generated link to your recipient
              </div>
            </div>
            <div className="step">
              <div className="step__number">3</div>
              <div className="step__text">
                <strong>Transfer directly</strong>
                File moves P2P via WebRTC with SHA-256 verification
              </div>
            </div>
          </div>
        </div>

        {/* Feature Cards */}
        <div className="features" id="features-grid">
          <div className="feature-card">
            <div className="feature-card__icon">🔒</div>
            <div className="feature-card__title">Zero Knowledge</div>
            <div className="feature-card__desc">
              Your data never touches our servers. True peer-to-peer privacy.
            </div>
          </div>
          <div className="feature-card">
            <div className="feature-card__icon">⚡</div>
            <div className="feature-card__title">Lightning Fast</div>
            <div className="feature-card__desc">
              WebRTC data channels for maximum speed — no middleman.
            </div>
          </div>
          <div className="feature-card">
            <div className="feature-card__icon">✅</div>
            <div className="feature-card__title">Verified Integrity</div>
            <div className="feature-card__desc">
              SHA-256 hash verification ensures zero data corruption.
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}

export default Home;
