require("dotenv").config();
const express = require("express");
const cors = require("cors");
const http = require("http");
const { Server } = require("socket.io");
const connectDB = require("./config/db");

const authRoutes = require("./routes/authRoutes");
const authMiddleware = require("./middleware/authMiddleware");
const propertyRoutes = require("./routes/propertyRoutes");
const maintenanceRoutes = require("./routes/maintenanceRoutes");
const maintenanceSocket = require("./sockets/maintenanceSocket");


const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
  },
});
app.set("io", io);
maintenanceSocket(io);


// Connect Database
connectDB();

// Middleware
// ===== BODY PARSING (CRITICAL FIX) =====
app.use(express.json({ type: "*/*" })); // <-- KEY LINE
app.use(express.urlencoded({ extended: true }));
app.use(cors());

app.get("/api/protected", authMiddleware, (req, res) => {
  res.json({ message: "You are authenticated", user: req.user });
});

app.use((req, res, next) => {
  req.url = req.url.replace(/%0A/gi, "").replace(/\n/g, "").replace(/\r/g, "");
  next();
});


app.use("/api/auth", authRoutes);
app.use("/api/properties", propertyRoutes);
app.use("/api/maintenance", maintenanceRoutes);


// Basic Route
app.get("/", (req, res) => {
  res.send("Backend is running...");
});

// Socket Connection
io.on("connection", (socket) => {
  console.log("A user connected:", socket.id);

  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);
  });
});

// Start Server
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
