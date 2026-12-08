
document.addEventListener("DOMContentLoaded", () => {
    const token = sessionStorage.getItem("medicareToken");
    const user = JSON.parse(sessionStorage.getItem("medicareUser") || "null");

    // Protect admin dashboard
    if (!token || !user || user.role !== "admin") {
        window.location.href = "../login.html";
        return;
    }

    const departmentSelect = document.getElementById("doctorDepartment");
    const doctorForm = document.getElementById("doctorForm");
    const doctorMessage = document.getElementById("doctorMessage");

    const departmentForm = document.getElementById("departmentForm");
    const departmentName = document.getElementById("departmentName");
    const departmentDescription = document.getElementById("departmentDescription");
    const departmentMessage = document.getElementById("departmentMessage");

    // Load departments
    async function loadDepartments() {
        try {
            const response = await fetch("/api/admin/departments", {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Unable to load departments");
            }

            if (departmentSelect) {
                departmentSelect.innerHTML =
                    '<option value="">Select Department</option>';

                data.departments.forEach(department => {
                    const option = document.createElement("option");
                    option.value = department._id;
                    option.textContent = department.name;
                    departmentSelect.appendChild(option);
                });
            }

        } catch (error) {
            if (departmentMessage) {
                departmentMessage.textContent = error.message;
            }
            if (doctorMessage) {
                doctorMessage.textContent = error.message;
            }
        }
    }

    // Add a department
    if (departmentForm) {
        departmentForm.addEventListener("submit", async event => {
            event.preventDefault();

            const button = departmentForm.querySelector(
                'button[type="submit"]'
            );

            const departmentData = {
                name: departmentName.value.trim(),
                description: departmentDescription.value.trim()
            };

            departmentMessage.textContent = "Adding department...";

            if (button) button.disabled = true;

            try {
                const response = await fetch("/api/admin/departments", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify(departmentData)
                });

                const data = await response.json();

                if (!response.ok || !data.success) {
                    throw new Error(
                        data.message || "Unable to add department"
                    );
                }

                departmentMessage.textContent =
                    "Department added successfully!";

                departmentForm.reset();

                await loadDepartments();

            } catch (error) {
                departmentMessage.textContent = error.message;
            } finally {
                if (button) button.disabled = false;
            }
        });
    }

    // Register a doctor
    if (doctorForm) {
        doctorForm.addEventListener("submit", async event => {
            event.preventDefault();

            if (!doctorForm.checkValidity()) {
                doctorForm.reportValidity();
                return;
            }

            const button = doctorForm.querySelector(
                'button[type="submit"]'
            );

            const doctorData = {
                name: document.getElementById("doctorName").value.trim(),
                email: document.getElementById("doctorEmail").value.trim(),
                password: document.getElementById("doctorPassword").value,
                specialization: document.getElementById("doctorSpecialization").value.trim(),
                department: departmentSelect.value,
                consultationFee: Number(
                    document.getElementById("doctorFee").value
                )
            };

            doctorMessage.textContent = "Registering doctor...";

            if (button) button.disabled = true;

            try {
                const response = await fetch("/api/admin/doctors", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify(doctorData)
                });

                const data = await response.json();

                if (!response.ok || !data.success) {
                    throw new Error(
                        data.message || "Doctor registration failed"
                    );
                }

                doctorMessage.textContent =
                    `Success! Doctor ID: ${data.doctor.doctorId}`;

                doctorForm.reset();

            } catch (error) {
                doctorMessage.textContent = error.message;
            } finally {
                if (button) button.disabled = false;
            }
        });
    }

    loadDepartments();
});
