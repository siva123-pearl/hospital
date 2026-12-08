
const mongoose = require("mongoose");

const billSchema = new mongoose.Schema({
  billId: { type: String, required: true, unique: true },
  patient: { type: mongoose.Schema.Types.ObjectId, ref: "Patient", required: true },
  appointment: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment" },
  items: [{ description: String, amount: { type: Number, min: 0 } }],
  subtotal: { type: Number, required: true, min: 0 },
  discount: { type: Number, default: 0, min: 0 },
  tax: { type: Number, default: 0, min: 0 },
  total: { type: Number, required: true, min: 0 },
  paymentStatus: { type: String, enum: ["unpaid", "partially_paid", "paid"], default: "unpaid" },
  paymentMethod: String
}, { timestamps: true });

module.exports = mongoose.model("Bill", billSchema);
