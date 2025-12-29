import express from "express";
import cors from "cors";
import fetch from "node-fetch";
import dotenv from "dotenv";
import db from "./db.js";
import { createServer } from "http";
import { Server } from "socket.io";

dotenv.config({ path: "key.env" });

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: "*", 
    methods: ["GET", "POST"],
  },
});

const PORT = process.env.PORT || 3000;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ limit: "10mb", extended: true }));
app.use(express.static("public"));

// ================= SSE Setup =================
let clients = [];

app.get("/api/users/stream", (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  clients.push(res);

  req.on("close", () => {
    clients = clients.filter(client => client !== res);
  });
});

function notifyNewUser(user) {
  clients.forEach(client => {
    client.write(`data: ${JSON.stringify(user)}\n\n`);
  });
}

// ================= AI Chat (Gemini) =================
app.post("/api/ask", async (req, res) => {
  const { message } = req.body;
  if (!message) return res.status(400).json({ error: "Message is required" });

  const healthKeywords = [
    "health", "doctor", "medicine", "fitness", "exercise",
    "diet", "nutrition", "yoga", "mental", "wellness",
    "symptoms", "treatment", "illness", "disease",
    "therapy", "medication", "home remedies", "healthcare"
  ];
  const isHealthQuery = healthKeywords.some(kw =>
    message.toLowerCase().includes(kw)
  );

  if (!isHealthQuery) {
    return res.json({
      answer: "❌ Sorry, I can only help with health-related questions."
    });
  }

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash-latest:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: {
            role: "system",
            parts: [
              {
                text: `You are HealthGuard AI. Only answer health-related questions (fitness, diet, medicine, mental health, wellness).
If the user asks anything else, politely say: "Sorry, I can only help with health-related questions."`
              }
            ]
          },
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
  const { name, email, password, gender, country_code, phone_number } = req.body;

  if (!name || !email || !password || !gender || !country_code || !phone_number) {
    return res.status(400).json({ error: "All fields are required" });
  }

  try {
    const [existing] = await db.execute(
      "SELECT * FROM users WHERE email = ?",
      [email]
    );

    if (existing.length > 0) {
      return res.status(400).json({ error: "Email already registered" });
    }

    // Insert new user
    const [result] = await db.execute(
      `INSERT INTO users (name, email, password, gender, country_code, phone_number)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [name, email, password, gender, country_code, phone_number]
    );

    const userId = result.insertId;

    const newUser = {
      user_id: userId,
      name,
      email,
      gender,
      country_code,
      phone_number
    };

    io.emit("newUser", newUser);
    notifyNewUser(newUser);

    res.json({ success: true, message: "Registration successful", user_id: userId });

  } catch (err) {
    console.error("Error registering user:", err);
    res.status(500).json({ error: "Failed to register user" });
  }
});


// ================= Messages =================
app.post("/api/messages", async (req, res) => {
  const { user_id, content, is_user } = req.body;
  if (!user_id || !content)
    return res.status(400).json({ error: "user_id and content are required" });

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
    res.json({ messages: rows });
  } catch (err) {
    console.error("Error fetching messages:", err);
    res.status(500).json({ error: "Failed to fetch messages" });
  }
});

// ================= LOGIN =================
app.post("/api/login", async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required" });
  }

  try {
    const [rows] = await db.execute(
      "SELECT * FROM users WHERE email = ? AND password = ?",
      [email, password]
    );

    if (rows.length === 0) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const user = rows[0];
    res.json({ user });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: "Failed to login" });
  }
});

// ================= Admin (fetch all users with chat count) =================
app.get("/api/users", async (req, res) => {
  try {
    const [rows] = await db.execute(`
      SELECT 
        u.user_id, u.name, u.email, u.gender, u.country_code, u.phone_number,
        COUNT(m.message_id) AS message_count
      FROM users u
      LEFT JOIN messages m ON u.user_id = m.user_id
      GROUP BY u.user_id
      ORDER BY u.created_at DESC
    `);
    res.json({ users: rows });
  } catch (err) {
    console.error("DB error:", err);
    res.status(500).json({ error: "Database error" });
  }
});

// ================= Server Start =================
httpServer.listen(PORT, () => {
  console.log(`✅ Server running at http://localhost:${PORT}`);
});