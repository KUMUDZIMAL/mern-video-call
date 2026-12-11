import { useRef, useEffect } from 'react'

function VideoPlayer({ stream, isLocal, userName, isMuted, isVideoOff, isScreenShare }) {
  const videoRef = useRef(null)

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream
    }
  }, [stream])

  const initials = userName
    .split(' ')
    .map((w) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2)

  return (
    <div className={`video-tile ${isLocal ? 'local' : ''} ${isScreenShare ? 'screen' : ''}`}>
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={isLocal}
        className={isVideoOff ? 'video-hidden' : ''}
      />

      {isVideoOff && !isScreenShare && (
        <div className="avatar-placeholder">
          <span>{initials}</span>
        </div>
      )}

      <div className="tile-name">
        {isLocal ? `${userName} (You)` : userName}
        {isScreenShare && ' 🖥️'}
      </div>

      {isMuted && (
        <div className="tile-mute-badge">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
            <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5-3c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
            <path d="M3 3l18 18" stroke="currentColor" strokeWidth="2" />
          </svg>
        </div>
      )}
    </div>
  )
}

export default VideoPlayer
