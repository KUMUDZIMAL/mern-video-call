import { useState, useRef, useEffect } from 'react'

function Chat({ messages, onSend, onClose }) {
  const [text, setText] = useState('')
  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const handleSend = (e) => {
    e.preventDefault()
    if (!text.trim()) return
    onSend(text.trim())
    setText('')
  }

  return (
    <div className="chat-panel">
      <div className="chat-header">
        <h3>In-Call Messages</h3>
        <button className="chat-close" onClick={onClose}>
          ✕
        </button>
      </div>

      <div className="chat-messages">
        {messages.length === 0 && (
          <p className="chat-empty">Abhi koi message nahi. Chat shuru karo!</p>
        )}
        {messages.map((msg, i) => (
          <div key={i} className={`chat-msg ${msg.isOwn ? 'own' : ''}`}>
            {!msg.isOwn && <span className="chat-author">{msg.userName}</span>}
            <p>{msg.message}</p>
            <span className="chat-time">{msg.time}</span>
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      <form className="chat-input-row" onSubmit={handleSend}>
        <input
          type="text"
          placeholder="Message likho..."
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="chat-input"
        />
        <button type="submit" className="chat-send">
          ➤
        </button>
      </form>
    </div>
  )
}

export default Chat
