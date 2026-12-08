

const express = require("express");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");

const User = require("../models/User");
const Doctor = require("../models/Doctor");
const Department = require("../models/Department");

const auth = require("../middleware/auth");
const roleAuth = require("../middleware/roleAuth");

const router = express.Router();
const Patient = require("../models/Patient");
const Appointment = require("../models/Appointment");

router.use(auth, roleAuth("admin"));



// ADMIN DASHBOARD: Live statistics
router.get("/dashboard/stats", async (req, res) => {
    try {
        const [
            totalPatients,
            totalDoctors,
            totalAppointments,
            pendingAppointments
        ] = await Promise.all([
            Patient.countDocuments(),
            Doctor.countDocuments(),
            Appointment.countDocuments(),
            Appointment.countDocuments({ status: "pending" })
        ]);

        res.json({
            success: true,
            statistics: {
                totalPatients,
                totalDoctors,
                totalAppointments,
                pendingAppointments
            }
        });

    } catch (error) {
        console.error("Dashboard statistics error:", error.message);

        res.status(500).json({
            success: false,
            message: "Unable to load dashboard statistics"
        });
    }
});


// Get departments
router.get("/departments", async (req, res) => {
    try {
        const departments = await Department.find({ isActive: true })
            .select("name description")
            .sort({ name: 1 });

        res.json({ success: true, departments });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            success: false,
            message: "Unable to load departments"
        });
    }
});

// Create department
router.post("/departments", async (req, res) => {
    try {
        const name = String(req.body.name || "").trim();

        if (!name) {
            return res.status(400).json({
                success: false,
                message: "Department name is required"
            });
        }

        const department = await Department.create({
            name,
            description: String(req.body.description || "").trim()
        });

        res.status(201).json({
            success: true,
            department
        });
    } catch (error) {
        res.status(error.code === 11000 ? 409 : 500).json({
            success: false,
            message: error.code === 11000
                ? "Department already exists"
                : "Unable to create department"
        });
    }
});

// Register doctor
router.post("/doctors", async (req, res) => {
    let createdUser = null;

    try {
        const {
            name,
            email,
            password,
            specialization,
            department,
            consultationFee
        } = req.body;

        const normalizedEmail = String(email || "").trim().toLowerCase();
        const fee = Number(consultationFee);

        if (
            !name || !normalizedEmail || !password ||
            !specialization || !department
        ) {
            return res.status(400).json({
                success: false,
                message: "Please complete all doctor details"
            });
        }

        if (String(password).length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must contain at least 8 characters"
            });
        }

        if (!Number.isFinite(fee) || fee < 0) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid consultation fee"
            });
        }

        if (!/^[a-f\d]{24}$/i.test(String(department))) {
            return res.status(400).json({
                success: false,
                message: "Invalid department"
            });
        }

        const selectedDepartment = await Department.findOne({
            _id: department,
            isActive: true
        });

        if (!selectedDepartment) {
            return res.status(404).json({
                success: false,
                message: "Department not found"
            });
        }

        if (await User.findOne({ email: normalizedEmail })) {
            return res.status(409).json({
                success: false,
                message: "Email already registered"
            });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        createdUser = await User.create({
            name: String(name).trim(),
            email: normalizedEmail,
            password: hashedPassword,
            role: "doctor"
        });

        const doctor = await Doctor.create({
            user: createdUser._id,
            doctorId: "DOC-" + Date.now() + "-" +
                crypto.randomBytes(3).toString("hex").toUpperCase(),
            department: selectedDepartment._id,
            specialization: String(specialization).trim(),
            consultationFee: fee,
            isAvailable: true
        });

        res.status(201).json({
            success: true,
            message: "Doctor registered successfully",
            doctor: {
                doctorId: doctor.doctorId,
                name: createdUser.name,
                email: createdUser.email
            }
        });
    } catch (error) {
        if (createdUser) {
            await User.deleteOne({ _id: createdUser._id }).catch(() => {});
        }

        console.error("Doctor registration error:", error.message);

        res.status(error.code === 11000 ? 409 : 500).json({
            success: false,
            message: error.code === 11000
                ? "This account or doctor ID already exists"
                : "Unable to register doctor"
        });
    }
});

module.exports = router;
