// Frontend module placeholder. Implement API integration in the matching development stage.

document.addEventListener("DOMContentLoaded", async () => {
    const token = sessionStorage.getItem("medicareToken");
    const user = JSON.parse(
        sessionStorage.getItem("medicareUser") || "null"
    );

    if (!token || !user) {
        window.location.href = "../login.html";
        return;
    }

    const role = user.role;
    console.log("Logged-in role:", role);

    if (!["admin", "doctor", "receptionist"].includes(role)) {
        window.location.href = "../login.html";
        return;
    }

    const endpoint = role === "doctor"
        ? "/api/appointments/doctor"
        : "/api/appointments/receptionist";

    const tableBody = document.getElementById(
        role === "admin"
            ? "adminAppointments"
            : role === "doctor"
                ? "doctorAppointments"
                : "receptionistAppointments"
    );

    if (!tableBody) {
        console.error("Appointment table body not found.");
        return;
    }

    function safe(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);
    }

    function formatDate(value) {
        if (!value) return "—";
        return new Date(value).toLocaleDateString("en-IN");
    }

    function statusBadge(status) {
        return `<span class="status ${safe(status)}">${safe(status)}</span>`;
    }

    async function loadAppointments() {
        tableBody.innerHTML =
            '<tr><td colspan="7">Loading appointments...</td></tr>';

        try {
            const response = await fetch(endpoint, {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

           const responseText = await response.text();
const data = responseText ? JSON.parse(responseText) : {};

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Unable to load appointments."
                );
            }

            const appointments = data.appointments || [];

            if (role === "doctor") {
                updateDoctorStats(data.statistics || {});
            } else if (role === "admin") {
                updateAdminStats(appointments);
            } else {
                updateReceptionistStats(appointments);
            }

            if (appointments.length === 0) {
                tableBody.innerHTML =
                    '<tr><td colspan="7">No appointments found.</td></tr>';
                return;
            }

            tableBody.innerHTML = appointments.map(item => {
                const patient = item.patient || {};
                const doctor = item.doctor || {};

                const patientName =
                    patient.user?.name || "Patient";

                const doctorName =
                    doctor.user?.name || "Doctor";

                const date = formatDate(item.appointmentDate);
                const time = safe(item.timeSlot);
                const status = safe(item.status);

                if (role === "doctor") {
    const completeButton = item.status === "confirmed"
        ? `<button type="button"
             data-action="complete"
             data-id="${safe(item._id)}">
             Complete Appointment
           </button>`
        : "";

    return `
        <tr>
            <td>${safe(item.appointmentId)}</td>
            <td>${safe(patient.patientId || "—")}</td>
            <td>${safe(patientName)}</td>
            <td>${date} ${time}</td>
            <td>${statusBadge(status)} ${completeButton}</td>
        </tr>`;
}
                const actions = ["admin", "receptionist"].includes(role)
                    && item.status === "pending"
                    ? `<button type="button" data-action="confirmed"
                         data-id="${safe(item._id)}">Confirm</button>
                       <button type="button" data-action="cancelled"
                         data-id="${safe(item._id)}">Cancel</button>`
                    : "";

                if (role === "receptionist") {
                    return `
                        <tr>
                            <td>${safe(item.appointmentId)}</td>
                            <td>${safe(patient.patientId || "—")}</td>
                            <td>${safe(patientName)}</td>
                            <td>${safe(doctorName)}</td>
                            <td>${date} ${time}<br>
                                ${statusBadge(status)} ${actions}
                            </td>
                        </tr>`;
                }

                return `
                    <tr>
                        <td>${safe(item.appointmentId)}</td>
                        <td>${safe(patientName)}</td>
                        <td>${safe(doctorName)}</td>
                        <td>${safe(item.department?.name || "—")}</td>
                        <td>${date} ${time}</td>
                        <td>${statusBadge(status)} ${actions}</td>
                    </tr>`;
            }).join("");

        } catch (error) {
            tableBody.innerHTML =
                `<tr><td colspan="7">${safe(error.message)}</td></tr>`;
        }
    }

    function updateDoctorStats(stats) {
        setText("doctorToday", stats.today);
        setText("doctorUpcoming", stats.upcoming);
        setText("doctorPatients", stats.assignedPatients);
        setText("doctorCompleted", stats.completed);
    }

    function updateAdminStats(appointments) {
        setText("adminAppointmentCount", appointments.length);
        setText(
            "adminPendingCount",
            appointments.filter(item => item.status === "pending").length
        );
    }

    function updateReceptionistStats(appointments) {
    const today = new Date();

    const countToday = appointments.filter(item => {
        const date = new Date(item.appointmentDate);
        return date.toDateString() === today.toDateString();
    }).length;

    const waiting = appointments.filter(
        item => item.status === "pending"
    ).length;

    setText("receptionistToday", countToday);
    setText("receptionistWaiting", waiting);
}

    function setText(id, value) {
        const element = document.getElementById(id);
        if (element) element.textContent = value ?? 0;
    }
    async function loadAdminStats() {
    try {
        const response = await fetch("/api/admin/dashboard/stats", {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        const responseText = await response.text();
        const data = responseText ? JSON.parse(responseText) : {};

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to load dashboard statistics.");
        }

        const stats = data.statistics || {};

        setText("totalPatients", stats.totalPatients);
        setText("totalDoctors", stats.totalDoctors);
        setText("totalAppointments", stats.totalAppointments);
        setText("pendingAppointments", stats.pendingAppointments);

    } catch (error) {
        console.error("Admin dashboard statistics:", error.message);

        setText("totalPatients", "—");
        setText("totalDoctors", "—");
        setText("totalAppointments", "—");
        setText("pendingAppointments", "—");
    }
}

async function loadReceptionistStats() {
    try {
        const headers = {
            Authorization: `Bearer ${token}`
        };

        const [patientResponse, billResponse] = await Promise.all([
            fetch("/api/patients", { headers }),
            fetch("/api/billing", { headers })
        ]);

        const patientText = await patientResponse.text();
const patientData = patientText ? JSON.parse(patientText) : {};
        const billText = await billResponse.text();
        const billData = billText ? JSON.parse(billText) : {};

        if (!patientResponse.ok || !patientData.success) {
            throw new Error("Unable to load patient statistics.");
        }

        if (!billResponse.ok || !billData.success) {
            throw new Error("Unable to load billing statistics.");
        }

        const today = new Date();

        const newPatients = (patientData.patients || []).filter(patient => {
            return new Date(patient.createdAt).toDateString() === today.toDateString();
        }).length;

        const pendingPayments = (billData.bills || []).filter(bill =>
            ["unpaid", "partially_paid"].includes(bill.paymentStatus)
        ).length;

        setText("receptionistNewPatients", newPatients);
        setText("receptionistPendingPayments", pendingPayments);

    } catch (error) {
        console.error("Receptionist dashboard statistics:", error.message);
        setText("receptionistNewPatients", "--");
        setText("receptionistPendingPayments", "--");
    }
}

    tableBody.addEventListener("click", async event => {

        async function loadReceptionistStats() {
    try {
        const headers = {
            Authorization: `Bearer ${token}`
        };

        const [patientResponse, billResponse] = await Promise.all([
            fetch("/api/patients", { headers }),
            fetch("/api/billing", { headers })
        ]);

        const patientText = await patientResponse.text();
        const patientData = patientText ? JSON.parse(patientText) : {};
        const billText = await billResponse.text();
        const billData = billText ? JSON.parse(billText) : {};

        if (!patientResponse.ok || !patientData.success) {
            throw new Error("Unable to load patient statistics.");
        }

        if (!billResponse.ok || !billData.success) {
            throw new Error("Unable to load billing statistics.");
        }

        const today = new Date();

        const newPatients = (patientData.patients || []).filter(patient => {
            const created = new Date(patient.createdAt);
            return created.toDateString() === today.toDateString();
        }).length;

        const pendingPayments = (billData.bills || []).filter(bill =>
            ["unpaid", "partially_paid"].includes(bill.paymentStatus)
        ).length;

        setText("receptionistNewPatients", newPatients);
        setText("receptionistPendingPayments", pendingPayments);

    } catch (error) {
        console.error("Receptionist dashboard statistics:", error.message);

        setText("receptionistNewPatients", "--");
        setText("receptionistPendingPayments", "--");
    }
}
        const button = event.target.closest("button[data-action]");
        if (!button) return;

        const id = button.dataset.id;
        const status = button.dataset.action;

        button.disabled = true;

        try {
            const isDoctorCompletion = status === "complete";

const response = await fetch(
    isDoctorCompletion
        ? `/api/appointments/${encodeURIComponent(id)}/complete`
        : `/api/appointments/${encodeURIComponent(id)}/status`,
    {
        method: "PATCH",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
        },
        ...(!isDoctorCompletion && {
            body: JSON.stringify({ status })
        })
    }
);
const responseText = await response.text();
const result = responseText ? JSON.parse(responseText) : {};

            if (!response.ok || !result.success) {
                throw new Error(result.message || "Status update failed.");
            }

            await loadAppointments();

        } catch (error) {
            alert(error.message);
            button.disabled = false;
        }
    });

   if (role === "admin") {
    await loadAdminStats();
}

if (role === "receptionist") {
    await loadReceptionistStats();
}

await loadAppointments();


});
