import { useState, useEffect, useRef, useCallback } from 'react'
import { io } from 'socket.io-client'
import VideoPlayer from './VideoPlayer'
import Chat from './Chat'
import { ICE_CONFIG } from '../iceConfig'

function Room({ userName, roomId, onLeave }) {
  const [peers, setPeers] = useState({})
  const [localStream, setLocalStream] = useState(null)
  const [audioEnabled, setAudioEnabled] = useState(true)
  const [videoEnabled, setVideoEnabled] = useState(true)
  const [isScreenSharing, setIsScreenSharing] = useState(false)
  const [chatOpen, setChatOpen] = useState(false)
  const [messages, setMessages] = useState([])
  const [unread, setUnread] = useState(0)
  const [copied, setCopied] = useState(false)
  const [participants, setParticipants] = useState(1)

  const socketRef = useRef(null)
  const localStreamRef = useRef(null)
  const screenStreamRef = useRef(null)
  const peersRef = useRef({})
  const pendingIceRef = useRef({})

  const createPeer = useCallback((targetId) => {
    if (peersRef.current[targetId]) return peersRef.current[targetId]

    const pc = new RTCPeerConnection(ICE_CONFIG)
    peersRef.current[targetId] = pc

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        pc.addTrack(track, localStreamRef.current)
      })
    }

    pc.onicecandidate = (e) => {
      if (e.candidate) {
        socketRef.current.emit('ice-candidate', {
          to: targetId,
          candidate: e.candidate,
        })
      }
    }

    pc.ontrack = (e) => {
      setPeers((prev) => ({
        ...prev,
        [targetId]: {
          ...prev[targetId],
          stream: e.streams[0],
        },
      }))
    }

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') {
        pc.close()
        delete peersRef.current[targetId]
        setPeers((prev) => {
          const next = { ...prev }
          delete next[targetId]
          return next
        })
      }
    }

    setPeers((prev) => ({
      ...prev,
      [targetId]: { pc, stream: null, userName: prev[targetId]?.userName || 'Guest', audio: true, video: true, screen: false },
    }))

    return pc
  }, [])

  useEffect(() => {
    let mounted = true

    async function init() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: { echoCancellation: true, noiseSuppression: true },
        })
        if (!mounted) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        localStreamRef.current = stream
        setLocalStream(stream)

        const envUrl = (import.meta.env.VITE_SERVER_URL || '').trim()
        const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
        const serverUrl = envUrl || (isLocalhost ? window.location.origin : 'https://mern-video-server.fly.dev')
        const socket = io(serverUrl)
        socketRef.current = socket

        socket.on('connect', () => {
          socket.emit('join-room', { roomId, userName })
        })

        socket.on('existing-users', async (userIds) => {
          setParticipants(userIds.length + 1)
          for (const id of userIds) {
            const pc = createPeer(id)
            const offer = await pc.createOffer()
            await pc.setLocalDescription(offer)
            socket.emit('offer', { to: id, offer })
          }
        })

        socket.on('user-joined', ({ userId, userName: name }) => {
          setPeers((prev) => ({
            ...prev,
            [userId]: {
              ...prev[userId],
              userName: name,
            },
          }))
          setParticipants((p) => p + 1)
        })

        socket.on('offer', async ({ from, offer }) => {
          const pc = createPeer(from)
          await pc.setRemoteDescription(new RTCSessionDescription(offer))
          const answer = await pc.createAnswer()
          await pc.setLocalDescription(answer)
          socket.emit('answer', { to: from, answer })

          const queued = pendingIceRef.current[from] || []
          for (const c of queued) {
            await pc.addIceCandidate(new RTCIceCandidate(c))
          }
          delete pendingIceRef.current[from]
        })

        socket.on('answer', async ({ from, answer }) => {
          const pc = peersRef.current[from]
          if (pc) {
            await pc.setRemoteDescription(new RTCSessionDescription(answer))
            const queued = pendingIceRef.current[from] || []
            for (const c of queued) {
              await pc.addIceCandidate(new RTCIceCandidate(c))
            }
            delete pendingIceRef.current[from]
          }
        })

        socket.on('ice-candidate', async ({ from, candidate }) => {
          const pc = peersRef.current[from]
          if (pc && pc.remoteDescription) {
            try {
              await pc.addIceCandidate(new RTCIceCandidate(candidate))
            } catch (e) {
              console.error('ICE error', e)
            }
          } else {
            if (!pendingIceRef.current[from]) pendingIceRef.current[from] = []
            pendingIceRef.current[from].push(candidate)
          }
        })

        socket.on('peer-audio-changed', ({ userId, enabled }) => {
          setPeers((prev) => ({ ...prev, [userId]: { ...prev[userId], audio: enabled } }))
        })

        socket.on('peer-video-changed', ({ userId, enabled }) => {
          setPeers((prev) => ({ ...prev, [userId]: { ...prev[userId], video: enabled } }))
        })

        socket.on('peer-screen-share', ({ userId, sharing }) => {
          setPeers((prev) => ({ ...prev, [userId]: { ...prev[userId], screen: sharing } }))
        })

        socket.on('user-left', ({ userId, userName: name }) => {
          if (peersRef.current[userId]) {
            peersRef.current[userId].close()
            delete peersRef.current[userId]
          }
          setPeers((prev) => {
            const next = { ...prev }
            delete next[userId]
            return next
          })
          setParticipants((p) => Math.max(1, p - 1))
        })

        socket.on('chat-message', (msg) => {
          setMessages((prev) => [...prev, { ...msg, isOwn: false }])
          setUnread((u) => u + 1)
        })
      } catch (err) {
        console.error('Media error:', err)
        alert('Camera/Mic access chahiye. Browser mein allow karo.')
      }
    }

    init()

    return () => {
      mounted = false
      localStreamRef.current?.getTracks().forEach((t) => t.stop())
      screenStreamRef.current?.getTracks().forEach((t) => t.stop())
      Object.values(peersRef.current).forEach((pc) => pc.close())
      socketRef.current?.emit('leave-room')
      socketRef.current?.disconnect()
    }
  }, [roomId, userName, createPeer])

  const toggleAudio = () => {
    const enabled = !audioEnabled
    localStreamRef.current?.getAudioTracks().forEach((t) => (t.enabled = enabled))
    setAudioEnabled(enabled)
    socketRef.current?.emit('toggle-audio', { roomId, enabled })
  }

  const toggleVideo = () => {
    const enabled = !videoEnabled
    localStreamRef.current?.getVideoTracks().forEach((t) => (t.enabled = enabled))
    setVideoEnabled(enabled)
    socketRef.current?.emit('toggle-video', { roomId, enabled })
  }

  const toggleScreenShare = async () => {
    if (isScreenSharing) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop())
      screenStreamRef.current = null

      const videoTrack = localStreamRef.current?.getVideoTracks()[0]
      Object.values(peersRef.current).forEach((pc) => {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video')
        if (sender && videoTrack) sender.replaceTrack(videoTrack)
      })

      setIsScreenSharing(false)
      socketRef.current?.emit('screen-share-stop', { roomId })
    } else {
      try {
        const screenStream = await navigator.mediaDevices.getDisplayMedia({
          video: { cursor: 'always' },
          audio: false,
        })
        screenStreamRef.current = screenStream
        const screenTrack = screenStream.getVideoTracks()[0]

        Object.values(peersRef.current).forEach((pc) => {
          const sender = pc.getSenders().find((s) => s.track?.kind === 'video')
          if (sender) sender.replaceTrack(screenTrack)
        })

        screenTrack.onended = () => toggleScreenShare()

        setIsScreenSharing(true)
        socketRef.current?.emit('screen-share-start', { roomId })
      } catch (e) {
        console.error('Screen share error', e)
      }
    }
  }

  const sendMessage = (text) => {
    const msg = {
      userName,
      message: text,
      time: new Date().toLocaleTimeString(),
      isOwn: true,
    }
    setMessages((prev) => [...prev, msg])
    socketRef.current?.emit('chat-message', { roomId, message: text, userName })
  }

  const copyRoomId = () => {
    navigator.clipboard.writeText(roomId)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const openChat = () => {
    setChatOpen(true)
    setUnread(0)
  }

  const peerEntries = Object.entries(peers)
  const totalVideos = peerEntries.length + 1
  const gridClass =
    totalVideos <= 1 ? 'single' : totalVideos <= 4 ? 'grid-2' : totalVideos <= 9 ? 'grid-3' : 'grid-4'

  return (
    <div className="room">
      <header className="room-header">
        <div className="room-info">
          <span className="room-id" onClick={copyRoomId} title="Copy Room ID">
            📋 {roomId} {copied && <em>(copied!)</em>}
          </span>
          <span className="room-participants">👥 {participants}</span>
        </div>
        <h2 className="room-title">Video Meeting</h2>
        <button className="btn-leave" onClick={onLeave}>
          Leave
        </button>
      </header>

      <main className={`video-grid ${gridClass}`}>
        <VideoPlayer
          stream={localStream}
          isLocal
          userName={userName}
          isMuted={!audioEnabled}
          isVideoOff={!videoEnabled}
          isScreenShare={isScreenSharing}
        />
        {peerEntries.map(([id, peer]) => (
          <VideoPlayer
            key={id}
            stream={peer.stream}
            userName={peer.userName}
            isMuted={!peer.audio}
            isVideoOff={!peer.video}
            isScreenShare={peer.screen}
          />
        ))}
      </main>

      {chatOpen && (
        <Chat messages={messages} onSend={sendMessage} onClose={() => setChatOpen(false)} />
      )}

      <footer className="controls">
        <button
          className={`ctrl-btn ${!audioEnabled ? 'off' : ''}`}
          onClick={toggleAudio}
          title={audioEnabled ? 'Mute' : 'Unmute'}
        >
          {audioEnabled ? '🎤' : '🔇'}
          <span>{audioEnabled ? 'Mute' : 'Unmute'}</span>
        </button>

        <button
          className={`ctrl-btn ${!videoEnabled ? 'off' : ''}`}
          onClick={toggleVideo}
          title={videoEnabled ? 'Video Off' : 'Video On'}
        >
          {videoEnabled ? '📷' : '📵'}
          <span>{videoEnabled ? 'Stop Video' : 'Start Video'}</span>
        </button>

        <button
          className={`ctrl-btn ${isScreenSharing ? 'active' : ''}`}
          onClick={toggleScreenShare}
          title="Share Screen"
        >
          🖥️
          <span>{isScreenSharing ? 'Stop Share' : 'Share'}</span>
        </button>

        <button className="ctrl-btn" onClick={() => setChatOpen(!chatOpen)} title="Chat">
          💬
          <span>Chat</span>
          {unread > 0 && <em className="unread-badge">{unread}</em>}
        </button>

        <button className="ctrl-btn danger" onClick={onLeave} title="Leave">
          📞
          <span>Leave</span>
        </button>
      </footer>
    </div>
  )
}

export default Room
