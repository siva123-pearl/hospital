
const dns = require("node:dns");
dns.setServers(["8.8.8.8", "1.1.1.1"]);

require("dotenv").config();

const mongoose = require("mongoose");
const connectDatabase = require("../config/database");
const User = require("../models/User");

async function checkAdmin() {
    try {
        await connectDatabase();

        const admin = await User.findOne({
            email: "siva4220@gmail.com"
        }).select("name email role isActive");

        if (!admin) {
            console.log("Admin account not found.");
        } else {
            console.log("Admin account found:");
            console.log("Name:", admin.name);
            console.log("Role:", admin.role);
            console.log("Active:", admin.isActive);
        }
    } catch (error) {
        console.log("Check failed:", error.message);
    } finally {
        await mongoose.disconnect();
    }
}

checkAdmin();
