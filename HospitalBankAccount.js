
const mongoose = require("mongoose");

const hospitalBankAccountSchema = new mongoose.Schema({
    bankName: {
        type: String,
        required: true,
        trim: true
    },
    accountHolderName: {
        type: String,
        required: true,
        trim: true
    },
    accountNumber: {
        type: String,
        required: true,
        trim: true
    },
    ifscCode: {
        type: String,
        required: true,
        uppercase: true,
        trim: true,
        match: /^[A-Z]{4}0[A-Z0-9]{6}$/
    },
    branchName: {
        type: String,
        trim: true,
        default: ""
    },
    upiId: {
        type: String,
        trim: true,
        default: ""
    },
    isActive: {
        type: Boolean,
        default: true
    }
}, { timestamps: true });

module.exports = mongoose.model(
    "HospitalBankAccount",
    hospitalBankAccountSchema
);
