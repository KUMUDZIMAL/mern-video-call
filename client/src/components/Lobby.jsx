import { useState } from 'react'

function Lobby({ onJoin }) {
  const [name, setName] = useState('')
  const [roomId, setRoomId] = useState('')
  const [error, setError] = useState('')

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!name.trim()) {
      setError('Apna naam enter karo')
      return
    }
    if (!roomId.trim()) {
      setError('Room ID enter karo')
      return
    }
    setError('')
    onJoin({ name: name.trim(), roomId: roomId.trim() })
  }

  const createRoom = () => {
    const id = Math.random().toString(36).substring(2, 8).toUpperCase()
    setRoomId(id)
  }

  return (
    <div className="lobby">
      <div className="lobby-card">
        <div className="lobby-logo">
          <svg viewBox="0 0 24 24" width="48" height="48" fill="none">
            <rect x="2" y="6" width="14" height="12" rx="2" fill="#2d8cff" />
            <path d="M17 10l5-3v10l-5-3v-4z" fill="#2d8cff" />
          </svg>
        </div>
        <h1>Video Meeting</h1>
        <p className="lobby-subtitle">Zoom jaisi video calling — free aur simple</p>

        <form onSubmit={handleSubmit}>
          <input
            type="text"
            placeholder="Aapka naam"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="lobby-input"
            maxLength={30}
          />

          <div className="room-row">
            <input
              type="text"
              placeholder="Room ID"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value.toUpperCase())}
              className="lobby-input"
            />
            <button type="button" className="btn-create" onClick={createRoom}>
              Naya Room
            </button>
          </div>

          {error && <p className="lobby-error">{error}</p>}

          <button type="submit" className="btn-join">
            Join Meeting
          </button>
        </form>

        <p className="lobby-hint">💡 Ek hi room ID daalo aur call start karo</p>
      </div>
    </div>
  )
}

export default Lobby
