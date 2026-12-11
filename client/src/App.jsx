import { useState } from 'react'
import Lobby from './components/Lobby'
import Room from './components/Room'
import './App.css'

function App() {
  const [session, setSession] = useState(null)

  const leave = () => setSession(null)

  return session ? (
    <Room userName={session.name} roomId={session.roomId} onLeave={leave} />
  ) : (
    <Lobby onJoin={setSession} />
  )
}

export default App
