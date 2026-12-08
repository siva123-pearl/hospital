
const mongoose = require("mongoose");

const patientSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true,
        unique: true
    },

    patientId: {
        type: String,
        required: true,
        unique: true
    },

    dateOfBirth: Date,
    phone: String,
    gender: {
        type: String,
        enum: ["male", "female", "other", "prefer-not-to-say"]
    },
    bloodGroup: {
        type: String,
        enum: ["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"]
    },
    address: String,
    emergencyContact: String

}, { timestamps: true });

module.exports = mongoose.model("Patient", patientSchema);
