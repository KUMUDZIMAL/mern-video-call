// ICE Servers Configuration
// STUN: Public address discover karta hai
// TURN: Strict NAT mein relay karta hai (fallback)

// Free TURN (Metered Open Relay - no signup needed)
const FREE_TURN_SERVERS = [
  {
    urls: 'turn:openrelay.metered.ca:80',
    username: 'openrelayproject',
    credential: 'openrelayproject',
  },
  {
    urls: 'turn:openrelay.metered.ca:443',
    username: 'openrelayproject',
    credential: 'openrelayproject',
  },
  {
    urls: 'turns:openrelay.metered.ca:443?transport=tcp',
    username: 'openrelayproject',
    credential: 'openrelayproject',
  },
]

// Optional: Apna custom TURN (env se) — zyada reliable ke liye
const TURN_URL = import.meta.env.VITE_TURN_URL || ''
const TURN_USER = import.meta.env.VITE_TURN_USER || ''
const TURN_PASS = import.meta.env.VITE_TURN_PASS || ''

const iceServers = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun3.l.google.com:19302' },
  ...FREE_TURN_SERVERS,
]

if (TURN_URL && TURN_USER && TURN_PASS) {
  iceServers.push({
    urls: TURN_URL,
    username: TURN_USER,
    credential: TURN_PASS,
  })
}

export const ICE_CONFIG = { iceServers }
