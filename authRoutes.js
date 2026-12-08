

const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const { body, validationResult } = require("express-validator");

const User = require("../models/User");
const Patient = require("../models/Patient");

const router = express.Router();
const { sendPasswordResetEmail } = require("../utils/email");

// PATIENT REGISTRATION
router.post(
  "/register",
  [
    body("name").trim().notEmpty().withMessage("Name is required"),
    body("email").trim().isEmail().withMessage("Enter a valid email"),
    body("password")
      .isLength({ min: 8 })
      .withMessage("Password must contain at least 8 characters"),
    body("phone").optional({ checkFalsy: true }).trim().isLength({ max: 20 }),
    body("dateOfBirth")
      .optional({ checkFalsy: true })
      .isISO8601()
      .withMessage("Enter a valid date of birth"),
    body("address").optional({ checkFalsy: true }).trim().isLength({ max: 300 }),
    body("emergencyContact")
      .optional({ checkFalsy: true })
      .trim()
      .isLength({ max: 100 })
  ],
  async (req, res) => {
    let createdUser = null;

    try {
      const errors = validationResult(req);

      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          errors: errors.array()
        });
      }

      if (!process.env.JWT_SECRET) {
        return res.status(500).json({
          success: false,
          message: "Server authentication configuration is missing"
        });
      }

    const {
  name,
  email,
  password,
  phone,
  dateOfBirth,
  gender,
  bloodGroup,
  address,
  emergencyContact
} = req.body;

      const normalizedEmail = email.trim().toLowerCase();

      const existingUser = await User.findOne({ email: normalizedEmail });

      if (existingUser) {
        return res.status(409).json({
          success: false,
          message: "An account with this email already exists"
        });
      }

      const hashedPassword = await bcrypt.hash(password, 12);

      createdUser = await User.create({
        name,
        email: normalizedEmail,
        password: hashedPassword,
        role: "patient"
      });

      const patientId =
        "PAT-" +
        Date.now() +
        "-" +
        crypto.randomBytes(3).toString("hex").toUpperCase();

      const patient = await Patient.create({
  user: createdUser._id,
  patientId,
  phone,
  dateOfBirth: dateOfBirth || undefined,
  gender,
  bloodGroup: bloodGroup || undefined,
  address,
  emergencyContact
});

      const token = jwt.sign(
        {
          userId: createdUser._id,
          role: createdUser.role
        },
        process.env.JWT_SECRET,
        { expiresIn: "1d" }
      );

      return res.status(201).json({
        success: true,
        message: "Patient registration successful",
        token,
        user: {
          id: createdUser._id,
          name: createdUser.name,
          email: createdUser.email,
          role: createdUser.role
        },
        patient: {
          patientId: patient.patientId
        }
      });
    } catch (error) {
      // Remove the user if patient profile creation failed.
      if (createdUser) {
        await User.deleteOne({ _id: createdUser._id }).catch(() => {});
      }

      if (error.code === 11000) {
        return res.status(409).json({
          success: false,
          message: "This email or patient ID is already registered"
        });
      }

      console.error("Registration error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Registration failed. Please try again."
      });
    }
  }
);

// LOGIN
router.post(
  "/login",
  [
    body("email").trim().isEmail().withMessage("Enter a valid email"),
    body("password").notEmpty().withMessage("Password is required")
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);

      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          errors: errors.array()
        });
      }

      if (!process.env.JWT_SECRET) {
        return res.status(500).json({
          success: false,
          message: "Server authentication configuration is missing"
        });
      }

      const email = req.body.email.trim().toLowerCase();
      const { password } = req.body;

      const user = await User.findOne({ email }).select("+password");

      if (!user || !user.isActive) {
        return res.status(401).json({
          success: false,
          message: "Invalid email or password"
        });
      }

      const passwordMatches = await bcrypt.compare(password, user.password);

      if (!passwordMatches) {
        return res.status(401).json({
          success: false,
          message: "Invalid email or password"
        });
      }

      const token = jwt.sign(
        {
          userId: user._id,
          role: user.role
        },
        process.env.JWT_SECRET,
        { expiresIn: "1d" }
      );

      let patientId = null;

      if (user.role === "patient") {
        const patient = await Patient.findOne({ user: user._id });
        patientId = patient ? patient.patientId : null;
      }

      return res.json({
        success: true,
        message: "Login successful",
        token,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role
        },
        patientId
      });
    } catch (error) {
      console.error("Login error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Login failed. Please try again."
      });
    }
  }
);


// FORGOT PASSWORD
router.post(
  "/forgot-password",
  [
    body("email").trim().isEmail().withMessage("Enter a valid email")
  ],
  async (req, res) => {
    const genericMessage =
      "If an account exists with that email, password reset instructions will be sent.";

    try {
      const errors = validationResult(req);

      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: "Enter a valid email address"
        });
      }

      const email = req.body.email.trim().toLowerCase();
      const user = await User.findOne({ email, isActive: true });

      if (user) {
        const resetToken = crypto.randomBytes(32).toString("hex");
        const hashedToken = crypto
          .createHash("sha256")
          .update(resetToken)
          .digest("hex");

        user.resetPasswordToken = hashedToken;
        user.resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000);

        await user.save();

        const resetLink =
          `${process.env.APP_URL}/reset-password.html?token=${resetToken}`;

        try {
          await sendPasswordResetEmail(user.email, resetLink);
        } catch (emailError) {
          user.resetPasswordToken = undefined;
          user.resetPasswordExpires = undefined;
          await user.save();

          console.error("Password reset email failed:", emailError.message);
        }
      }

      return res.json({
        success: true,
        message: genericMessage
      });
    } catch (error) {
      console.error("Forgot password error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Unable to process your request right now."
      });
    }
  }
);

// RESET PASSWORD
router.post(
  "/reset-password",
  [
    body("token").notEmpty().withMessage("Reset token is required"),
    body("password")
      .isLength({ min: 8 })
      .withMessage("Password must contain at least 8 characters")
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);

      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          message: "Enter a valid token and password of at least 8 characters"
        });
      }

      const { token, password } = req.body;

      const hashedToken = crypto
        .createHash("sha256")
        .update(token)
        .digest("hex");

      const user = await User.findOne({
        resetPasswordToken: hashedToken,
        resetPasswordExpires: { $gt: new Date() },
        isActive: true
      }).select("+password");

      if (!user) {
        return res.status(400).json({
          success: false,
          message: "Reset link is invalid or expired. Please request a new one."
        });
      }

      user.password = await bcrypt.hash(password, 12);
      user.resetPasswordToken = undefined;
      user.resetPasswordExpires = undefined;

      await user.save();

      return res.json({
        success: true,
        message: "Password reset successful. Please log in with your new password."
      });

    } catch (error) {
      console.error("Reset password error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Unable to reset password. Please try again."
      });
    }
  }
);


module.exports = router;
