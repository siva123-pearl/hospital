
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  password: { type: String, required: true, select: false },
  role: {
    type: String,
    enum: ["patient", "doctor", "receptionist", "admin"],
    required: true
  },
  isActive: { type: Boolean, default: true },

  // Password reset fields
  resetPasswordToken: { type: String, select: false },
  resetPasswordExpires: { type: Date, select: false }

}, { timestamps: true });

module.exports = mongoose.model("User", userSchema);
