const dns = require("node:dns");
dns.setServers(["8.8.8.8", "1.1.1.1"]);
require("dotenv").config();

const mongoose = require("mongoose");

async function removeOldIndex() {
    try {
        await mongoose.connect(process.env.MONGO_URI);

        await mongoose.connection.collection("appointments")
            .dropIndex("bookingId_1");

        console.log("Old bookingId index removed successfully.");

        const indexes = await mongoose.connection
            .collection("appointments").indexes();

        console.log("Remaining indexes:");
        console.log(JSON.stringify(indexes, null, 2));

    } catch (error) {
        console.log("ERROR:", error.message);
    } finally {
        await mongoose.disconnect();
    }
}

removeOldIndex();
