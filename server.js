const dns = require("node:dns");

dns.setServers(["8.8.8.8", "1.1.1.1"]);
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");
const connectDatabase = require("./config/database");
const errorHandler = require("./middleware/errorHandler");

const authRoutes = require("./routes/authRoutes");
const appointmentRoutes = require("./routes/appointmentRoutes");
const doctorRoutes = require("./routes/doctorRoutes");
const adminRoutes = require("./routes/adminRoutes");
const app = express();
const notificationRoutes = require("./routes/notificationRoutes");
const billingRoutes = require("./routes/billingRoutes");
const patientRoutes = require("./routes/patientRoutes");
const bankAccountRoutes = require("./routes/bankAccountRoutes");

app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));
app.use("/api/notifications", notificationRoutes);

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "MediCare API is running",
    database: require("mongoose").connection.readyState === 1 ? "connected" : "disconnected"
  });
});

// API route modules will be mounted here as they are implemented.
// API routes
app.use("/api/auth", authRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/doctors", doctorRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/billing", billingRoutes);
app.use("/api/patients", patientRoutes);
app.use("/api/bank-accounts", bankAccountRoutes);

// Error handler (keep this after the routes)
app.use(errorHandler);

const PORT = process.env.PORT || 3000;

async function startServer() {
  try {
    await connectDatabase();
    app.listen(PORT, () => {
      console.log(`MediCare server running at http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
}

startServer();
