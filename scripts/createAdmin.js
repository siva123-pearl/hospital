const dns = require("node:dns");
dns.setServers(["8.8.8.8", "1.1.1.1"]);
require("dotenv").config();


const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const readline = require("readline/promises");
const { stdin: input, stdout: output } = require("process");

const connectDatabase = require("../config/database");
const User = require("../models/User");

const rl = readline.createInterface({ input, output });

async function createAdmin() {
    try {
        await connectDatabase();

        const existingAdmin = await User.findOne({ role: "admin" });

        if (existingAdmin) {
            console.log("An admin account already exists. No new account created.");
            return;
        }

        const name = (await rl.question("Enter admin name: ")).trim();
        const email = (await rl.question("Enter admin email: ")).trim().toLowerCase();
        const password = await rl.question("Enter a new admin password: ");

        if (!name || !email || password.length < 12) {
            throw new Error("Name and email are required. Password must be at least 12 characters.");
        }

        const existingUser = await User.findOne({ email });

        if (existingUser) {
            throw new Error("This email is already registered. Choose another email.");
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        await User.create({
            name,
            email,
            password: hashedPassword,
            role: "admin",
            isActive: true
        });

        console.log("Admin account created successfully!");
        console.log("You can now log in using the admin email and password.");
    } catch (error) {
        console.error("Admin setup failed:", error.message);
        process.exitCode = 1;
    } finally {
        rl.close();
        await mongoose.disconnect().catch(() => {});
    }
}

createAdmin();
