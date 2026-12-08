const dns = require("node:dns");
dns.setServers(["8.8.8.8", "1.1.1.1"]);
require("dotenv").config();

const mongoose = require("mongoose");
const Appointment = require("./models/Appointment");

async function check() {
    try {
        await mongoose.connect(process.env.MONGO_URI);

        const total = await Appointment.countDocuments();
        const missingBookingId = await Appointment.countDocuments({
            bookingId: { $exists: false }
        });

        console.log("Total appointments:", total);
        console.log("Appointments missing bookingId:", missingBookingId);

    } catch (error) {
        console.log("ERROR:", error.message);
    } finally {
        await mongoose.disconnect();
    }
}

check();
