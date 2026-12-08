
const express = require("express");
const mongoose = require("mongoose");

const Notification = require("../models/Notification");
const User = require("../models/User");

const auth = require("../middleware/auth");
const roleAuth = require("../middleware/roleAuth");

const router = express.Router();

// All notification routes require login
router.use(auth);

// GET notifications for logged-in user
router.get("/", async (req, res) => {
    try {
        const notifications = await Notification.find({
            recipient: req.user._id
        }).sort({ createdAt: -1 });

        const unreadCount = await Notification.countDocuments({
            recipient: req.user._id,
            readAt: null
        });

        res.json({
            success: true,
            notifications,
            unreadCount
        });
    } catch (error) {
        console.error("Load notifications:", error);
        res.status(500).json({
            success: false,
            message: "Unable to load notifications"
        });
    }
});

// CREATE notification (admin only)
router.post("/", roleAuth("admin"), async (req, res) => {
    try {
        const { recipient, title, message, type } = req.body;

        if (
            !mongoose.Types.ObjectId.isValid(recipient) ||
            !String(title || "").trim() ||
            !String(message || "").trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Recipient, title and message are required"
            });
        }

        const user = await User.findById(recipient);

        if (!user || !user.isActive) {
            return res.status(404).json({
                success: false,
                message: "Active recipient not found"
            });
        }

        const allowedTypes = [
            "appointment",
            "billing",
            "announcement",
            "general"
        ];

        if (type && !allowedTypes.includes(type)) {
            return res.status(400).json({
                success: false,
                message: "Invalid notification type"
            });
        }

        const notification = await Notification.create({
            recipient,
            title: String(title).trim(),
            message: String(message).trim(),
            type: type || "general"
        });

        res.status(201).json({
            success: true,
            message: "Notification created",
            notification
        });

    } catch (error) {
        console.error("Create notification:", error);
        res.status(500).json({
            success: false,
            message: "Unable to create notification"
        });
    }
});

// MARK one notification as read
router.patch("/:id/read", async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid notification ID"
            });
        }

        const notification = await Notification.findOneAndUpdate(
            {
                _id: req.params.id,
                recipient: req.user._id
            },
            { readAt: new Date() },
            { new: true }
        );

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification not found"
            });
        }

        res.json({
            success: true,
            message: "Notification marked as read",
            notification
        });

    } catch (error) {
        console.error("Mark notification read:", error);
        res.status(500).json({
            success: false,
            message: "Unable to update notification"
        });
    }
});

// MARK all notifications as read
router.patch("/read-all", async (req, res) => {
    try {
        await Notification.updateMany(
            {
                recipient: req.user._id,
                readAt: null
            },
            { readAt: new Date() }
        );

        res.json({
            success: true,
            message: "All notifications marked as read"
        });

    } catch (error) {
        console.error("Mark all read:", error);
        res.status(500).json({
            success: false,
            message: "Unable to update notifications"
        });
    }
});

// DELETE one notification belonging to logged-in user
router.delete("/:id", async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid notification ID"
            });
        }

        const notification = await Notification.findOneAndDelete({
            _id: req.params.id,
            recipient: req.user._id
        });

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification not found"
            });
        }

        res.json({
            success: true,
            message: "Notification deleted"
        });

    } catch (error) {
        console.error("Delete notification:", error);
        res.status(500).json({
            success: false,
            message: "Unable to delete notification"
        });
    }
});

module.exports = router;
