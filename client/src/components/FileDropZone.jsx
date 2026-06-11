/**
 * FileDropZone Component
 * 
 * Drag-and-drop file upload area with hover animation, click-to-browse fallback,
 * file preview, and size validation.
 */

import { useState, useRef, useCallback } from 'react';
import { MAX_FILE_SIZE, formatFileSize } from '@/lib/constants';

function FileDropZone({ onFileSelect, disabled }) {
  const [isDragging, setIsDragging] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [error, setError] = useState(null);
  const inputRef = useRef(null);

  const validateAndSelect = useCallback((file) => {
    setError(null);

    if (!file) return;

    if (file.size > MAX_FILE_SIZE) {
      setError(`File too large. Maximum size is ${formatFileSize(MAX_FILE_SIZE)}.`);
      return;
    }

    if (file.size === 0) {
      setError('Cannot share an empty file.');
      return;
    }

    setSelectedFile(file);
    if (onFileSelect) onFileSelect(file);
  }, [onFileSelect]);

  const handleDragOver = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const file = e.dataTransfer.files[0];
    validateAndSelect(file);
  }, [validateAndSelect]);

  const handleClick = () => {
    if (!disabled && inputRef.current) {
      inputRef.current.click();
    }
  };

  const handleInputChange = (e) => {
    const file = e.target.files[0];
    validateAndSelect(file);
  };

  const handleRemove = (e) => {
    e.stopPropagation();
    setSelectedFile(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = '';
    if (onFileSelect) onFileSelect(null);
  };

  const getFileIcon = (type) => {
    if (!type) return '📄';
    if (type.startsWith('image/')) return '🖼️';
    if (type.startsWith('video/')) return '🎬';
    if (type.startsWith('audio/')) return '🎵';
    if (type.includes('pdf')) return '📕';
    if (type.includes('zip') || type.includes('rar') || type.includes('tar')) return '📦';
    if (type.includes('text') || type.includes('javascript') || type.includes('json')) return '📝';
    return '📄';
  };

  // Show file info if a file is selected
  if (selectedFile) {
    return (
      <div className="file-info" id="selected-file-info">
        <div className="file-info__icon">
          {getFileIcon(selectedFile.type)}
        </div>
        <div className="file-info__details">
          <div className="file-info__name">{selectedFile.name}</div>
          <div className="file-info__meta">
            {formatFileSize(selectedFile.size)} · {selectedFile.type || 'Unknown type'}
          </div>
        </div>
        {!disabled && (
          <button
            className="file-info__remove"
            onClick={handleRemove}
            title="Remove file"
            id="remove-file-btn"
          >
            ✕
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      className={`dropzone ${isDragging ? 'dropzone--active' : ''}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={handleClick}
      id="file-dropzone"
    >
      <input
        ref={inputRef}
        type="file"
        className="dropzone__input"
        onChange={handleInputChange}
        disabled={disabled}
        id="file-input"
      />

      <div className="dropzone__icon">📁</div>
      <div className="dropzone__title">
        {isDragging ? 'Drop your file here' : 'Drag & drop a file here'}
      </div>
      <div className="dropzone__subtitle">
        or click to browse from your device
      </div>
      <div className="dropzone__limit">
        Max {formatFileSize(MAX_FILE_SIZE)}
      </div>

      {error && (
        <div style={{
          marginTop: '12px',
          color: 'var(--error)',
          fontSize: '0.85rem',
          fontWeight: 500,
        }}>
          ⚠️ {error}
        </div>
      )}
    </div>
  );
}

export default FileDropZone;
