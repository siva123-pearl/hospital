
require("dotenv").config();

const dns = require("node:dns");
dns.setServers(["8.8.8.8", "1.1.1.1"]);

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const connectDatabase = require("../config/database");
const User = require("../models/User");

async function resetAdminPassword() {
    try {
        const password = process.env.ADMIN_NEW_PASSWORD;

        if (!password || password.length < 12) {
            throw new Error("Password must contain at least 12 characters.");
        }

        await connectDatabase();

        const admin = await User.findOne({
            email: "siva4220@gmail.com",
            role: "admin"
        });

        if (!admin) {
            throw new Error("Existing Admin account not found.");
        }

        admin.password = await bcrypt.hash(password, 12);
        admin.isActive = true;

        await admin.save();

        console.log("Admin password updated successfully.");
    } catch (error) {
        console.error("Password reset failed:", error.message);
        process.exitCode = 1;
    } finally {
        await mongoose.disconnect().catch(() => {});
    }
}

resetAdminPassword();
