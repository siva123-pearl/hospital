
const express = require("express");

const HospitalBankAccount = require("../models/HospitalBankAccount");
const auth = require("../middleware/auth");
const roleAuth = require("../middleware/roleAuth");

const router = express.Router();

// All bank account routes require staff authentication.
router.use(auth);


// Admin and receptionist can view active accounts.
router.get("/", roleAuth("admin", "receptionist"), async (req, res) => {
    try {
        const accounts = await HospitalBankAccount.find({ isActive: true })
            .select("-__v")
            .sort({ createdAt: -1 });

        const safeAccounts = accounts.map(account => {
            const obj = account.toObject();

            if (req.user.role !== "admin") {
                const digits = String(obj.accountNumber || "");
                obj.accountNumber = digits.length > 4
                    ? `****${digits.slice(-4)}`
                    : "****";
            }

            return obj;
        });

        res.json({ success: true, accounts: safeAccounts });
    } catch (error) {
        console.error("Load bank accounts:", error.message);
        res.status(500).json({
            success: false,
            message: "Unable to load bank accounts"
        });
    }
});

// Only admin can add a hospital bank account.
router.post("/", roleAuth("admin"), async (req, res) => {
    try {
        const {
            bankName,
            accountHolderName,
            accountNumber,
            ifscCode,
            branchName,
            upiId
        } = req.body;

        if (
            !bankName?.trim() ||
            !accountHolderName?.trim() ||
            !accountNumber?.trim() ||
            !ifscCode?.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Bank name, account holder, account number and IFSC are required"
            });
        }

        const account = await HospitalBankAccount.create({
            bankName,
            accountHolderName,
            accountNumber,
            ifscCode,
            branchName,
            upiId
        });

        res.status(201).json({
            success: true,
            message: "Hospital bank account added successfully",
            account
        });
    } catch (error) {
        console.error("Add bank account:", error.message);
        res.status(400).json({
            success: false,
            message: "Unable to add bank account. Check the details."
        });
    }
});

// Admin can deactivate an account.
router.patch("/:id/deactivate", roleAuth("admin"), async (req, res) => {
    try {
        const account = await HospitalBankAccount.findByIdAndUpdate(
            req.params.id,
            { isActive: false },
            { new: true }
        );

        if (!account) {
            return res.status(404).json({
                success: false,
                message: "Bank account not found"
            });
        }

        res.json({
            success: true,
            message: "Bank account deactivated"
        });
    } catch (error) {
        res.status(400).json({
            success: false,
            message: "Unable to deactivate bank account"
        });
    }
});

module.exports = router;
