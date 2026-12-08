
const express = require("express");
const mongoose = require("mongoose");

const Bill = require("../models/Bill");
const Patient = require("../models/Patient");
const Appointment = require("../models/Appointment");

const auth = require("../middleware/auth");
const roleAuth = require("../middleware/roleAuth");

const router = express.Router();

router.use(auth, roleAuth("admin", "receptionist"));

// GET all bills
router.get("/", async (req, res) => {
    try {
        const bills = await Bill.find()
            .populate({
                path: "patient",
                populate: { path: "user", select: "name email" }
            })
            .populate("appointment")
            .sort({ createdAt: -1 });

        res.json({ success: true, bills });
    } catch (error) {
        console.error("Load bills:", error);
        res.status(500).json({
            success: false,
            message: "Unable to load billing records"
        });
    }
});

// CREATE a bill
router.post("/", async (req, res) => {
    try {
        const { patient, appointment, items, discount = 0, tax = 0 } = req.body;

        if (!mongoose.Types.ObjectId.isValid(patient)) {
            return res.status(400).json({
                success: false,
                message: "Select a valid patient"
            });
        }

        const patientRecord = await Patient.findById(patient);

        if (!patientRecord) {
            return res.status(404).json({
                success: false,
                message: "Patient not found"
            });
        }

        if (!Array.isArray(items) || items.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Add at least one billing item"
            });
        }

        const cleanItems = items.map(item => ({
            description: String(item.description || "").trim(),
            amount: Number(item.amount)
        }));

        if (cleanItems.some(item =>
            !item.description ||
            !Number.isFinite(item.amount) ||
            item.amount < 0
        )) {
            return res.status(400).json({
                success: false,
                message: "Check the billing item descriptions and amounts"
            });
        }

        const cleanDiscount = Number(discount);
        const cleanTax = Number(tax);

        if (
            !Number.isFinite(cleanDiscount) ||
            !Number.isFinite(cleanTax) ||
            cleanDiscount < 0 ||
            cleanTax < 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid discount or tax"
            });
        }

        const subtotal = cleanItems.reduce(
            (sum, item) => sum + item.amount, 0
        );

        if (cleanDiscount > subtotal) {
            return res.status(400).json({
                success: false,
                message: "Discount cannot exceed subtotal"
            });
        }

        let appointmentRecord;

        if (appointment) {
            if (!mongoose.Types.ObjectId.isValid(appointment)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid appointment"
                });
            }

            appointmentRecord = await Appointment.findById(appointment);

            if (!appointmentRecord) {
                return res.status(404).json({
                    success: false,
                    message: "Appointment not found"
                });
            }
        }

        const total = subtotal - cleanDiscount + cleanTax;

        const bill = await Bill.create({
            billId: "BILL-" + Date.now(),
            patient,
            ...(appointmentRecord ? { appointment } : {}),
            items: cleanItems,
            subtotal,
            discount: cleanDiscount,
            tax: cleanTax,
            total,
            paymentStatus: "unpaid"
        });

        res.status(201).json({
            success: true,
            message: "Bill created successfully",
            bill
        });

    } catch (error) {
        console.error("Create bill:", error);
        res.status(500).json({
            success: false,
            message: "Unable to create bill"
        });
    }
});

// UPDATE payment status
router.patch("/:id/payment", async (req, res) => {
    try {
        const { paymentStatus, paymentMethod } = req.body;

        const allowedStatuses = [
            "unpaid",
            "partially_paid",
            "paid"
        ];

        if (!allowedStatuses.includes(paymentStatus)) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment status"
            });
        }

        const bill = await Bill.findByIdAndUpdate(
            req.params.id,
            {
                paymentStatus,
                ...(paymentMethod !== undefined
                    ? { paymentMethod: String(paymentMethod).trim() }
                    : {})
            },
            { new: true, runValidators: true }
        );

        if (!bill) {
            return res.status(404).json({
                success: false,
                message: "Bill not found"
            });
        }

        res.json({
            success: true,
            message: "Payment status updated",
            bill
        });

    } catch (error) {
        console.error("Update payment:", error);
        res.status(500).json({
            success: false,
            message: "Unable to update payment"
        });
    }
});

module.exports = router;
