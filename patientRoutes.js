
const express = require("express");
const router = express.Router();

const Patient = require("../models/Patient");
const auth = require("../middleware/auth");
const roleAuth = require("../middleware/roleAuth");

// Admin and Receptionist can view patients for billing
router.get("/", auth, roleAuth("admin", "receptionist"), async (req, res) => {
    try {
        const patients = await Patient.find()
            .populate("user", "name email")
            .sort({ createdAt: -1 });

        res.json({
            success: true,
            patients
        });

    } catch (error) {
        console.error("Load patients:", error);

        res.status(500).json({
            success: false,
            message: "Unable to load patients"
        });
    }
});

module.exports = router;
