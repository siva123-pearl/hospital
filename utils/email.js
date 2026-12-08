
const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: Number(process.env.EMAIL_PORT || 587),
  secure: process.env.EMAIL_SECURE === "true",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASSWORD
  }
});

async function sendPasswordResetEmail(email, resetLink) {
  if (
    !process.env.EMAIL_HOST ||
    !process.env.EMAIL_USER ||
    !process.env.EMAIL_PASSWORD
  ) {
    throw new Error("Email service is not configured");
  }

  return transporter.sendMail({
    from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
    to: email,
    subject: "MediCare Password Reset",
    text: `You requested a password reset.

Open this link to create a new password:
${resetLink}

This link expires in 15 minutes. If you did not request this, ignore this email.`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:550px;margin:auto;padding:25px">
        <h2 style="color:#168b70">MediCare</h2>
        <h3>Password Reset Request</h3>
        <p>We received a request to reset your password.</p>
        <a href="${resetLink}"
           style="display:inline-block;background:#168b70;color:white;padding:12px 22px;text-decoration:none;border-radius:6px">
           Reset Password
        </a>
        <p>This link expires in 15 minutes.</p>
        <p>If you did not request this, ignore this email.</p>
      </div>
    `
  });
}

module.exports = { sendPasswordResetEmail };
