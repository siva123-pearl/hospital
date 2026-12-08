
document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("appointmentForm");
    const departmentSelect = document.getElementById("department");
    const doctorSelect = document.getElementById("doctor");
    const dateInput = document.getElementById("date");
    const message = document.getElementById("appointmentMessage");

    if (!form || !departmentSelect || !doctorSelect) {
        return;
    }

    const token = sessionStorage.getItem("medicareToken");
    const user = JSON.parse(
        sessionStorage.getItem("medicareUser") || "null"
    );

    let doctors = [];
    let isSubmitting = false;

    // Set today's date as the earliest appointment date.
    const today = new Date();
    const localDate =
        today.getFullYear() + "-" +
        String(today.getMonth() + 1).padStart(2, "0") + "-" +
        String(today.getDate()).padStart(2, "0");

    dateInput.min = localDate;

    // Fill patient details from the logged-in account.
    if (user) {
        document.getElementById("patientName").value =
            user.name || "";

        document.getElementById("email").value =
            user.email || "";
    }

    function showMessage(text, success = false) {
        message.textContent = text;
        message.style.color = success ? "green" : "red";
    }

    // Load actual doctors from MongoDB.
    async function loadDoctors() {
        try {
            const response = await fetch("/api/doctors");
            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Unable to load doctors");
            }

            doctors = data.doctors || [];

            // Load departments from available doctors.
            const departments = [
                ...new Set(
                    doctors
                        .map(doctor => doctor.department?.name)
                        .filter(Boolean)
                )
            ];

            departmentSelect.innerHTML =
                '<option value="">Select Department</option>';

            departments.forEach(name => {
                const option = document.createElement("option");
                option.value = name;
                option.textContent = name;
                departmentSelect.appendChild(option);
            });

            doctorSelect.innerHTML =
                '<option value="">Select Department First</option>';

        } catch (error) {
            showMessage(error.message);
        }
    }

    // Show doctors belonging to the selected department.
    departmentSelect.addEventListener("change", () => {
        const selectedDepartment = departmentSelect.value;

        doctorSelect.innerHTML =
            '<option value="">Select Doctor</option>';

        const filteredDoctors = doctors.filter(doctor =>
            doctor.department?.name === selectedDepartment
        );

        filteredDoctors.forEach(doctor => {
            const option = document.createElement("option");

            // Backend requires the MongoDB Doctor ID.
            option.value = doctor._id;

            const doctorName =
                doctor.user?.name || "Doctor";

            option.textContent = doctorName;

            doctorSelect.appendChild(option);
        });
    });

    // Submit appointment to the backend.
    form.addEventListener("submit", async event => {
    event.preventDefault();

    if (isSubmitting) return;

        if (!token || !user || user.role !== "patient") {
            showMessage(
                "Please log in using your patient account before booking."
            );
            return;
        }

        const doctorId = doctorSelect.value;
        const date = dateInput.value;
        const timeSlot = document.getElementById("time").value;
        const reason = document.getElementById("reason").value;

        if (!doctorId || !date || !timeSlot) {
            showMessage("Please complete all required appointment details.");
            return;
        }

        const submitButton = form.querySelector(
            'button[type="submit"]'
        );

        isSubmitting = true;
submitButton.disabled = true;
submitButton.textContent = "Submitting...";

        try {
            const response = await fetch("/api/appointments", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify({
                    doctorId,
                    date,
                    timeSlot,
                    reason
                })
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Appointment submission failed."
                );
            }

            showMessage(
                "Appointment submitted successfully! Appointment ID: " +
                data.appointment.appointmentId +
                ". Status: " + data.appointment.status,
                true
            );

            form.reset();

            // Restore the earliest date after resetting.
            dateInput.min = localDate;

            doctorSelect.innerHTML =
                '<option value="">Select Department First</option>';

        } catch (error) {
            showMessage(error.message);
        } finally {
            
    isSubmitting = false;
    submitButton.disabled = false;
    submitButton.textContent = "Submit Appointment Request";

        }
    });

    loadDoctors();
});
