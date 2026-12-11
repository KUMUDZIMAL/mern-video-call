import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import cors from "cors";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

app.use(cors());
app.use(express.json());

app.get("/api", (req, res) => {
  res.json({ message: "Server is running! 🚀" });
});

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

const rooms = new Map();

io.on("connection", (socket) => {
  console.log(`User connected: ${socket.id}`);

  socket.on("join-room", ({ roomId, userName }) => {
    socket.join(roomId);
    socket.data.userName = userName;
    socket.data.roomId = roomId;

    if (!rooms.has(roomId)) {
      rooms.set(roomId, new Set());
    }
    rooms.get(roomId).add(socket.id);

    const usersInRoom = [...rooms.get(roomId)].filter((id) => id !== socket.id);
    socket.emit("existing-users", usersInRoom);
    socket.to(roomId).emit("user-joined", { userId: socket.id, userName });

    console.log(`${userName} joined room ${roomId}. Users: ${rooms.get(roomId).size}`);
  });

  socket.on("offer", ({ to, offer }) => {
    io.to(to).emit("offer", { from: socket.id, offer });
  });

  socket.on("answer", ({ to, answer }) => {
    io.to(to).emit("answer", { from: socket.id, answer });
  });

  socket.on("ice-candidate", ({ to, candidate }) => {
    io.to(to).emit("ice-candidate", { from: socket.id, candidate });
  });

  socket.on("toggle-audio", ({ roomId, enabled }) => {
    socket.to(roomId).emit("peer-audio-changed", { userId: socket.id, enabled });
  });

  socket.on("toggle-video", ({ roomId, enabled }) => {
    socket.to(roomId).emit("peer-video-changed", { userId: socket.id, enabled });
  });

  socket.on("screen-share-start", ({ roomId }) => {
    socket.to(roomId).emit("peer-screen-share", { userId: socket.id, sharing: true });
  });

  socket.on("screen-share-stop", ({ roomId }) => {
    socket.to(roomId).emit("peer-screen-share", { userId: socket.id, sharing: false });
  });

  socket.on("chat-message", ({ roomId, message, userName }) => {
    socket.to(roomId).emit("chat-message", {
      userId: socket.id,
      userName,
      message,
      time: new Date().toLocaleTimeString(),
    });
  });

  socket.on("leave-room", () => {
    handleLeave(socket);
  });

  socket.on("disconnect", () => {
    handleLeave(socket);
    console.log(`User disconnected: ${socket.id}`);
  });
});

function handleLeave(socket) {
  const { roomId, userName } = socket.data;
  if (!roomId) return;

  socket.to(roomId).emit("user-left", { userId: socket.id, userName });

  const room = rooms.get(roomId);
  if (room) {
    room.delete(socket.id);
    if (room.size === 0) {
      rooms.delete(roomId);
    }
  }
}

const PORT = process.env.PORT || 5000;
httpServer.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
