
document.addEventListener("DOMContentLoaded", () => {

    // 1. Footer year
    const year = document.getElementById("year");

    if (year) {
        year.textContent = new Date().getFullYear();
    }

    // 2. Mobile navigation
    const menuButton = document.querySelector(".menu-toggle");
    const navLinks = document.querySelector(".nav-links");

    if (menuButton && navLinks) {
        menuButton.addEventListener("click", () => {
            navLinks.classList.toggle("open");

            const isOpen = navLinks.classList.contains("open");
            menuButton.setAttribute("aria-expanded", String(isOpen));
        });
    }

    // 3. Scroll animations
    document.documentElement.classList.add("js-enabled");

    const revealElements = document.querySelectorAll(".reveal");

    if ("IntersectionObserver" in window) {
        const observer = new IntersectionObserver((entries, currentObserver) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add("visible");
                    currentObserver.unobserve(entry.target);
                }
            });
        }, {
            threshold: 0.1
        });

        revealElements.forEach(element => observer.observe(element));
    } else {
        revealElements.forEach(element => {
            element.classList.add("visible");
        });
    }

    // 4. Prevent selecting a past appointment date
    const appointmentDate = document.getElementById("date");

    if (appointmentDate) {
        const today = new Date();
        const localDate = new Date(
            today.getTime() - today.getTimezoneOffset() * 60000
        ).toISOString().split("T")[0];

        appointmentDate.min = localDate;
    }

   

    
    // 6. Login API connection
    const loginForm = document.getElementById("loginForm");

    if (loginForm) {
        loginForm.addEventListener("submit", async event => {
            event.preventDefault();

            const email = document.getElementById("loginEmail").value.trim();
            const password = document.getElementById("loginPassword").value;
            const message = document.getElementById("loginMessage");
            const button = loginForm.querySelector('button[type="submit"]');

            if (!loginForm.checkValidity()) {
                loginForm.reportValidity();
                return;
            }

            message.textContent = "Checking login details...";
            button.disabled = true;

            try {
                const response = await fetch("/api/auth/login", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({ email, password })
                });

                const data = await response.json();

                if (!response.ok || !data.success) {
                    throw new Error(data.message || "Login failed");
                }

                // Store authentication details for protected API requests.
                sessionStorage.setItem("medicareToken", data.token);
                sessionStorage.setItem("medicareUser", JSON.stringify(data.user));

                if (data.patientId) {
                    sessionStorage.setItem("patientId", data.patientId);
                }

                const dashboards = {
                    patient: "patient/dashboard.html",
                    doctor: "doctor/dashboard.html",
                    receptionist: "receptionist/dashboard.html",
                    admin: "admin/dashboard.html"
                };

                const destination = dashboards[data.user.role];

                if (!destination) {
                    throw new Error("Your account has an unsupported role.");
                }

                message.textContent = "Login successful. Opening dashboard...";

                window.location.href = destination;

            } catch (error) {
                message.textContent = error.message;
            } finally {
                button.disabled = false;
            }
        });
    }

    // 7. Patient Registration API
const registerForm = document.getElementById("registerForm");

if (registerForm) {
  registerForm.addEventListener("submit", async event => {
    event.preventDefault();

    const message = document.getElementById("registerMessage");
    const password = document.getElementById("registerPassword").value;
    const confirmPassword = document.getElementById("confirmPassword").value;
    const button = registerForm.querySelector('button[type="submit"]');

    if (!registerForm.checkValidity()) {
      registerForm.reportValidity();
      return;
    }

    if (password !== confirmPassword) {
      message.textContent = "Passwords do not match.";
      return;
    }

    const patientData = {
      name: document.getElementById("fullName").value.trim(),
      email: document.getElementById("registerEmail").value.trim(),
      phone: document.getElementById("registerPhone").value.trim(),
      dateOfBirth: document.getElementById("dob").value,
      gender: document.getElementById("gender").value,
      bloodGroup: document.getElementById("bloodGroup").value,
      address: document.getElementById("address").value.trim(),
      password
    };

    message.textContent = "Creating your patient account...";
    button.disabled = true;

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(patientData)
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Registration failed.");
      }

      sessionStorage.setItem("medicareToken", data.token);
      sessionStorage.setItem("medicareUser", JSON.stringify(data.user));

      if (data.patientId) {
        sessionStorage.setItem("patientId", data.patientId);
      }

      message.textContent =
        "Registration successful! Your Patient ID is: " + data.patientId;

      registerForm.reset();

    } catch (error) {
      message.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
}
});