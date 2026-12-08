
document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("resetPasswordForm");
    const message = document.getElementById("resetMessage");
    const button = form.querySelector('button[type="submit"]');

    const token = new URLSearchParams(window.location.search)
        .get("token");

    if (!token) {
        message.textContent = "Invalid reset link. Please request a new one.";
        message.style.color = "red";
        button.disabled = true;
        return;
    }

    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        const password = document.getElementById("newPassword").value;
        const confirmPassword =
            document.getElementById("confirmPassword").value;

        if (password.length < 8) {
            message.textContent = "Password must contain at least 8 characters.";
            message.style.color = "red";
            return;
        }

        if (password !== confirmPassword) {
            message.textContent = "Passwords do not match.";
            message.style.color = "red";
            return;
        }

        button.disabled = true;
        button.textContent = "Updating...";

        try {
            const response = await fetch("/api/auth/reset-password", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ token, password })
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Password reset failed.");
            }

            message.textContent = data.message;
            message.style.color = "green";
            form.reset();
            button.disabled = true;

        } catch (error) {
            message.textContent = error.message;
            message.style.color = "red";
            button.disabled = false;

        } finally {
            if (!button.disabled) {
                button.textContent = "Update Password";
            }
        }
    });
});
