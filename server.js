import express from "express";
import cors from "cors";
import fetch from "node-fetch";
import dotenv from "dotenv";
import db from "./db.js";
import { createServer } from "http";
import { Server } from "socket.io";

dotenv.config({ path: "key.env" });

const app = express();
const httpServer = createServer(app); // Wrap Express inside HTTP server
const io = new Server(httpServer, {
  cors: {
    origin: "*", // ⚠️ change "*" to your frontend domain in production
    methods: ["GET", "POST"],
  },
});

const PORT = process.env.PORT || 3000;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ limit: "10mb", extended: true }));
app.use(express.static("public"));

// ================= AI Chat (Gemini) =================
app.post("/api/ask", async (req, res) => {
  const { message } = req.body;
  if (!message) return res.status(400).json({ error: "Message is required" });

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: message }] }],
        }),
      }
    );

    const data = await response.json();

    if (
      data.candidates &&
      data.candidates[0].content &&
      data.candidates[0].content.parts[0].text
    ) {
      res.json({ answer: data.candidates[0].content.parts[0].text });
    } else {
      res.json({ answer: "No response from AI" });
    }
  } catch (err) {
    console.error("Error calling Gemini API:", err);
    res.status(500).json({ error: "Failed to fetch AI response" });
  }
});

// ================= Register =================
app.post("/api/register", async (req, res) => {
  const { name, email, password, photoUrl } = req.body;

  if (!name || !email || !password) {
    return res
      .status(400)
      .json({ error: "Name, Email and Password are required" });
  }

  try {
    // insert user
    const [result] = await db.execute(
      `INSERT INTO users (name, email, password) VALUES (?, ?, ?)`,
      [name, email, password]
    );
    const userId = result.insertId;

    // optional photo
    if (photoUrl) {
      await db.execute(
        `INSERT INTO photos (user_id, photo_url) VALUES (?, ?)`,
        [userId, photoUrl]
      );
    }

    // ✅ Emit new user event to admin panel
    io.emit("newUser", { id: userId, name, email });

    res.json({ success: true, message: "Registration successful" });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(400).json({ error: "Email already registered" });
    }
    console.error("Error registering user:", err);
    res.status(500).json({ error: "Failed to register user" });
  }
});

// ================= Login =================
app.post("/api/login", async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password)
    return res.status(400).json({ error: "Email and Password are required" });

  try {
    const [rows] = await db.execute(
      `SELECT * FROM users WHERE email = ? AND password = ?`,
      [email, password]
    );

    if (rows.length === 0) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    res.json({ success: true, message: "Login successful", user: rows[0] });
  } catch (err) {
    console.error("Error logging in user:", err);
    res.status(500).json({ error: "Login failed" });
  }
});

// ================= Messages =================
app.post("/api/messages", async (req, res) => {
  const { user_id, content, is_user } = req.body;
  if (!user_id || !content)
    return res
      .status(400)
      .json({ error: "user_id and content are required" });

  try {
    const [result] = await db.execute(
      "INSERT INTO messages (user_id, content, is_user) VALUES (?, ?, ?)",
      [user_id, content, is_user ? 1 : 0]
    );
    res.json({ success: true, message_id: result.insertId });
  } catch (err) {
    console.error("Error saving message:", err);
    res.status(500).json({ error: "Failed to save message" });
  }
});

app.get("/api/messages/:user_id", async (req, res) => {
  const { user_id } = req.params;
  try {
    const [rows] = await db.execute(
      "SELECT * FROM messages WHERE user_id = ? ORDER BY created_at ASC",
      [user_id]
    );
    res.json({ success: true, history: rows });
  } catch (err) {
    console.error("Error fetching messages:", err);
    res.status(500).json({ error: "Failed to fetch chat history" });
  }
});

// ================= Admin (fetch all users with chat count) =================
app.get("/api/users", async (req, res) => {
  try {
    const [rows] = await db.execute(`
      SELECT u.id, u.name, u.email, COUNT(m.id) AS total_chats
      FROM users u
      LEFT JOIN messages m ON u.id = m.user_id
      GROUP BY u.id
      ORDER BY u.created_at DESC
    `);
    res.json({ users: rows });
  } catch (err) {
    console.error("DB error:", err);
    res.status(500).json({ error: "Database error" });
  }
});

// ================= Socket.IO =================
io.on("connection", (socket) => {
  console.log("👤 Admin connected:", socket.id);

  socket.on("disconnect", () => {
    console.log("❌ Admin disconnected:", socket.id);
  });
});
let activeUsers = 0;

io.on("connection", (socket) => {
  console.log("🟢 A user connected");
  activeUsers++;
  io.emit("activeUsers", activeUsers);

  socket.on("disconnect", () => {
    console.log("🔴 A user disconnected");
    activeUsers--;
    io.emit("activeUsers", activeUsers);
  });
});


// ================= Server Start =================
httpServer.listen(PORT, () => {
  console.log(`✅ Server running at http://localhost:${PORT}`);
});
