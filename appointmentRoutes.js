
const express = require("express");
const mongoose = require("mongoose");
const crypto = require("crypto");

const Appointment = require("../models/Appointment");
const Patient = require("../models/Patient");
const Doctor = require("../models/Doctor");
const auth = require("../middleware/auth");
const roleAuth = require("../middleware/roleAuth");

const router = express.Router();

// PATIENT: Submit appointment
router.post("/", auth, roleAuth("patient"), async (req, res) => {
  try {
    const { doctorId, date, timeSlot, reason } = req.body;

    if (!mongoose.Types.ObjectId.isValid(doctorId)) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid doctor"
      });
    }

    if (!date || !timeSlot || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({
        success: false,
        message: "Valid appointment date and time are required"
      });
    }

    const appointmentDate = new Date(date + "T00:00:00.000Z");

    if (
      Number.isNaN(appointmentDate.getTime()) ||
      appointmentDate.toISOString().slice(0, 10) !== date
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment date"
      });
    }

    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    if (appointmentDate < today) {
      return res.status(400).json({
        success: false,
        message: "Please select today or a future date"
      });
    }

    const allowedSlots = [
      "09:00 AM", "10:00 AM", "11:00 AM",
      "12:00 PM", "02:00 PM", "03:00 PM",
      "04:00 PM"
    ];

    if (!allowedSlots.includes(timeSlot)) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment time"
      });
    }

    const patient = await Patient.findOne({ user: req.user._id });

    if (!patient) {
      return res.status(404).json({
        success: false,
        message: "Patient profile not found"
      });
    }

    const doctor = await Doctor.findById(doctorId);

    if (!doctor || !doctor.isAvailable) {
      return res.status(404).json({
        success: false,
        message: "Selected doctor is unavailable"
      });
    }

    const existingBooking = await Appointment.findOne({
      doctor: doctor._id,
      appointmentDate,
      timeSlot,
      status: { $in: ["pending", "confirmed"] }
    });

    if (existingBooking) {
      return res.status(409).json({
        success: false,
        message: "This doctor already has a booking for that time"
      });
    }

    const appointment = await Appointment.create({
      appointmentId:
        "APT-" + Date.now() + "-" +
        crypto.randomBytes(3).toString("hex").toUpperCase(),
      patient: patient._id,
      doctor: doctor._id,
      department: doctor.department || undefined,
      appointmentDate,
      timeSlot,
      reason: typeof reason === "string"
        ? reason.trim().slice(0, 500) : "",
      status: "pending"
    });

    return res.status(201).json({
      success: true,
      message: "Appointment request submitted successfully",
      appointment: {
        appointmentId: appointment.appointmentId,
        date: appointment.appointmentDate,
        timeSlot: appointment.timeSlot,
        status: appointment.status
      }
    });

  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "This appointment slot has just been booked"
      });
    }

    console.error("Appointment creation error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Unable to submit appointment request"
    });
  }
});

// RECEPTIONIST / ADMIN: View all appointments
router.get(
  "/receptionist",
  auth,
  roleAuth("receptionist", "admin"),
  async (req, res) => {
    try {
      const appointments = await Appointment.find()
        .sort({ createdAt: -1 })
        .populate({
          path: "patient",
          populate: {
            path: "user",
            select: "name email"
          }
        })
        .populate({
          path: "doctor",
          populate: {
            path: "user",
            select: "name"
          }
        })
        .populate("department", "name");

      res.json({
        success: true,
        count: appointments.length,
        appointments
      });

    } catch (error) {
      console.error(error.message);
      res.status(500).json({
        success: false,
        message: "Unable to load appointment requests"
      });
    }
  }
);

// RECEPTIONIST / ADMIN: Confirm or cancel appointment
router.patch(
  "/:id/status",
  auth,
  roleAuth("receptionist", "admin"),
  async (req, res) => {
    try {
      const { status } = req.body;

      if (!["confirmed", "cancelled"].includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid appointment status"
        });
      }

      const appointment = await Appointment.findById(req.params.id);

      if (!appointment) {
        return res.status(404).json({
          success: false,
          message: "Appointment not found"
        });
      }

      if (appointment.status !== "pending") {
        return res.status(409).json({
          success: false,
          message: "Only pending appointments can be updated"
        });
      }

      appointment.status = status;
      await appointment.save();

      res.json({
        success: true,
        message: `Appointment ${status} successfully`,
        appointment
      });

    } catch (error) {
      console.error(error.message);
      res.status(500).json({
        success: false,
        message: "Unable to update appointment"
      });
    }
  }
);

// DOCTOR: View own appointments
router.get("/doctor", auth, roleAuth("doctor"), async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ user: req.user._id })
      .populate("department", "name");

    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: "Doctor profile not found"
      });
    }

    const appointments = await Appointment.find({
      doctor: doctor._id
    })
      .sort({ appointmentDate: 1, timeSlot: 1 })
      .populate({
        path: "patient",
        select: "patientId phone",
        populate: {
          path: "user",
          select: "name email"
        }
      })
      .populate("department", "name");

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const todayAppointments = appointments.filter(item => {
      const date = new Date(item.appointmentDate);
      return date >= today && date < tomorrow;
    });

    const upcomingAppointments = appointments.filter(item =>
      new Date(item.appointmentDate) >= tomorrow &&
      ["pending", "confirmed"].includes(item.status)
    );

    const completedAppointments = appointments.filter(
      item => item.status === "completed"
    );

    const patientIds = new Set(
      appointments.filter(item => item.patient)
        .map(item => String(item.patient._id))
    );

    res.json({
      success: true,
      doctor: {
        doctorId: doctor.doctorId,
        name: req.user.name,
        specialization: doctor.specialization,
        department: doctor.department?.name || "Not assigned"
      },
      statistics: {
        today: todayAppointments.length,
        upcoming: upcomingAppointments.length,
        assignedPatients: patientIds.size,
        completed: completedAppointments.length
      },
      appointments
    });

  } catch (error) {
    console.error(error.message);
    res.status(500).json({
      success: false,
      message: "Unable to load doctor dashboard"
    });
  }
});


// DOCTOR: Complete an appointment assigned to the logged-in doctor
router.patch(
  "/:id/complete",
  auth,
  roleAuth("doctor"),
  async (req, res) => {
    try {
      const doctor = await Doctor.findOne({
        user: req.user._id
      });

      if (!doctor) {
        return res.status(404).json({
          success: false,
          message: "Doctor profile not found"
        });
      }

      const appointment = await Appointment.findOne({
        _id: req.params.id,
        doctor: doctor._id
      });

      if (!appointment) {
        return res.status(404).json({
          success: false,
          message: "Appointment not found or not assigned to you"
        });
      }

      if (appointment.status !== "confirmed") {
        return res.status(400).json({
          success: false,
          message: "Only confirmed appointments can be completed"
        });
      }

      appointment.status = "completed";
      await appointment.save();

      return res.json({
        success: true,
        message: "Appointment completed successfully",
        appointment
      });

    } catch (error) {
      console.error("Appointment completion error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Unable to complete appointment"
      });
    }

  }
);

module.exports = router;
module.exports = router;

