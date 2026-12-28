
const express = require("express");
const http = require("http");
const mongoose = require("mongoose");
const cors = require("cors");
const { Server } = require("socket.io");

require("dotenv").config();

const patientRoutes = require("./routes/patientRoutes");
const settingsRoutes = require("./routes/settingsRoutes");

const {
  refreshQueueState,
} = require("./controllers/patientController");

const app = express();

app.use(cors());
app.use(express.json());

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST", "PUT", "DELETE"],
  },
});

// MAKE SOCKET AVAILABLE TO ROUTES
app.use((req, res, next) => {
  req.io = io;
  next();
});

app.use("/api/patient", patientRoutes);
app.use("/api/settings", settingsRoutes);

app.get("/", (req, res) => {
  res.send("SyncX Backend Running");
});

// SOCKET CONNECTION
io.on("connection", (socket) => {
  console.log("Socket Connected:", socket.id);

  socket.on("disconnect", () => {
    console.log("Socket Disconnected:", socket.id);
  });
});

// DATABASE AND SERVER STARTUP
const PORT = process.env.PORT || 5005;

const startServer = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);

    console.log("MongoDB Connected Successfully");

    // RESTORE CORRECT REMAINING TIME AFTER RESTART
    await refreshQueueState();

    // SERVER-AUTHORITATIVE TIMER
    let refreshing = false;

    setInterval(async () => {
      if (refreshing) return;

      refreshing = true;

      try {
        const changed = await refreshQueueState();

        if (changed) {
          io.emit("queueUpdated");
        }
      } catch (error) {
        console.error("TIMER ERROR:", error);
      } finally {
        refreshing = false;
      }
    }, 5000);

    server.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("SERVER STARTUP ERROR:", error);
    process.exit(1);
  }
};

startServer();
