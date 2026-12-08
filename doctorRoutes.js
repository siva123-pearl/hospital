
const express = require("express");
const router = express.Router();
const Doctor = require("../models/Doctor");

// Get available doctors for appointment booking
router.get("/", async (req, res) => {
    try {
        const doctors = await Doctor.find({ isAvailable: true })
            .populate("user", "name email")
            .populate("department", "name");

        res.json({
            success: true,
            doctors
        });

    } catch (error) {
        console.error("Doctor List Error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to load doctors"
        });
    }
});

module.exports = router;
