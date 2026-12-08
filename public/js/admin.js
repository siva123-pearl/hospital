
document.addEventListener("DOMContentLoaded", () => {
    const token = sessionStorage.getItem("medicareToken");
    const user = JSON.parse(sessionStorage.getItem("medicareUser") || "null");

    if (!token || !user || user.role !== "admin") {
        window.location.href = "../login.html";
        return;
    }

    const headers = {
        Authorization: `Bearer ${token}`
    };

    const money = amount =>
        "₹" + Number(amount || 0).toLocaleString("en-IN", {
            maximumFractionDigits: 2
        });

    async function getData(url) {
        const response = await fetch(url, { headers });
        const data = await response.json();

        if (!response.ok || !data.success) {
            throw new Error(data.message || "Unable to load data");
        }

        return data;
    }

    function showMessage(id, message) {
        const element = document.getElementById(id);
        if (element) element.textContent = message;
    }

    function makeTable(headersList, rows) {
        const table = document.createElement("table");
        table.className = "admin-data-table";

        const thead = document.createElement("thead");
        const headerRow = document.createElement("tr");

        headersList.forEach(label => {
            const th = document.createElement("th");
            th.textContent = label;
            headerRow.appendChild(th);
        });

        thead.appendChild(headerRow);
        table.appendChild(thead);

        const tbody = document.createElement("tbody");

        rows.forEach(row => {
            const tr = document.createElement("tr");

            row.forEach(value => {
                const td = document.createElement("td");
                td.textContent = value;
                tr.appendChild(td);
            });

            tbody.appendChild(tr);
        });

        table.appendChild(tbody);
        return table;
    }

    // DEPARTMENTS
    const departmentSelect = document.getElementById("doctorDepartment");
    const doctorForm = document.getElementById("doctorForm");
    const doctorMessage = document.getElementById("doctorMessage");
    const departmentForm = document.getElementById("departmentForm");
    const departmentName = document.getElementById("departmentName");
    const departmentDescription = document.getElementById("departmentDescription");
    const departmentMessage = document.getElementById("departmentMessage");

    async function loadDepartments() {
        try {
            const data = await getData("/api/admin/departments");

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
            showMessage("departmentMessage", error.message);
            showMessage("doctorMessage", error.message);
        }
    }

    if (departmentForm) {
        departmentForm.addEventListener("submit", async event => {
            event.preventDefault();

            const button = departmentForm.querySelector('button[type="submit"]');
            if (button) button.disabled = true;

            showMessage("departmentMessage", "Adding department...");

            try {
                const response = await fetch("/api/admin/departments", {
                    method: "POST",
                    headers: {
                        ...headers,
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        name: departmentName.value.trim(),
                        description: departmentDescription.value.trim()
                    })
                });

                const data = await response.json();

                if (!response.ok || !data.success) {
                    throw new Error(data.message || "Unable to add department");
                }

                departmentForm.reset();
                showMessage("departmentMessage", "Department added successfully.");
                await loadDepartments();
            } catch (error) {
                showMessage("departmentMessage", error.message);
            } finally {
                if (button) button.disabled = false;
            }
        });
    }

    if (doctorForm) {
        doctorForm.addEventListener("submit", async event => {
            event.preventDefault();

            if (!doctorForm.checkValidity()) {
                doctorForm.reportValidity();
                return;
            }

            const button = doctorForm.querySelector('button[type="submit"]');
            if (button) button.disabled = true;

            const doctorData = {
                name: document.getElementById("doctorName").value.trim(),
                email: document.getElementById("doctorEmail").value.trim(),
                password: document.getElementById("doctorPassword").value,
                specialization: document.getElementById("doctorSpecialization").value.trim(),
                department: departmentSelect.value,
                consultationFee: Number(document.getElementById("doctorFee").value)
            };

            showMessage("doctorMessage", "Registering doctor...");

            try {
                const response = await fetch("/api/admin/doctors", {
                    method: "POST",
                    headers: {
                        ...headers,
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify(doctorData)
                });

                const data = await response.json();

                if (!response.ok || !data.success) {
                    throw new Error(data.message || "Doctor registration failed");
                }

                doctorForm.reset();
                showMessage(
                    "doctorMessage",
                    `Doctor registered successfully. ID: ${data.doctor.doctorId}`
                );
            } catch (error) {
                showMessage("doctorMessage", error.message);
            } finally {
                if (button) button.disabled = false;
            }
        });
    }

    // BILLING MANAGEMENT
    async function loadBilling() {
        const message = document.getElementById("billingMessage");
        if (message) message.textContent = "Loading billing records...";

        try {
            const data = await getData("/api/billing");
            const bills = data.bills || [];

            const paid = bills.filter(bill => bill.paymentStatus === "paid").length;
            const pending = bills.filter(
                bill => bill.paymentStatus === "unpaid" ||
                        bill.paymentStatus === "partially_paid"
            ).length;

            document.getElementById("totalBills").textContent = bills.length;
            document.getElementById("paidBills").textContent = paid;
            document.getElementById("pendingBills").textContent = pending;

            const container = message?.parentElement;
            if (!container) return;

            const oldTable = container.querySelector(".billing-records-table");
            if (oldTable) oldTable.remove();

            const rows = bills.slice(0, 10).map(bill => {
                const patientName = bill.patient?.user?.name || "Patient unavailable";
                const date = bill.createdAt
                    ? new Date(bill.createdAt).toLocaleDateString("en-IN")
                    : "—";

                return [
                    bill.billId || "—",
                    patientName,
                    date,
                    money(bill.total),
                    bill.paymentStatus || "unpaid"
                ];
            });

            const table = makeTable(
                ["Bill ID", "Patient", "Date", "Amount", "Payment Status"],
                rows
            );
            table.classList.add("billing-records-table");
            container.appendChild(table);

            message.textContent = bills.length
                ? `Showing ${Math.min(bills.length, 10)} of ${bills.length} bills.`
                : "No bills have been created yet.";
        } catch (error) {
            showMessage("billingMessage", "Billing error: " + error.message);
        }
    }

    // HOSPITAL REPORTS
    async function loadReports() {
        showMessage("reportMessage", "Loading hospital reports...");

        try {
            const [appointmentData, patientData, doctorData, billingData] =
                await Promise.all([
                    getData("/api/appointments/receptionist"),
                    getData("/api/patients"),
                    getData("/api/doctors"),
                    getData("/api/billing")
                ]);

            const appointments = appointmentData.appointments || [];
            const patients = patientData.patients || [];
            const doctors = doctorData.doctors || [];
            const bills = billingData.bills || [];

            document.getElementById("reportAppointments").textContent =
                appointments.length;

            document.getElementById("reportPatients").textContent =
                patients.length;

            document.getElementById("reportDoctors").textContent =
                doctors.length;

            const paidRevenue = bills
                .filter(bill => bill.paymentStatus === "paid")
                .reduce((sum, bill) => sum + Number(bill.total || 0), 0);

            const pendingAmount = bills
                .filter(bill => bill.paymentStatus !== "paid")
                .reduce((sum, bill) => sum + Number(bill.total || 0), 0);

            const completed = appointments.filter(
                item => item.status === "completed"
            ).length;

            const pendingAppointments = appointments.filter(
                item => item.status === "pending"
            ).length;

            showMessage(
                "reportMessage",
                `Paid revenue: ${money(paidRevenue)} | ` +
                `Outstanding bill totals: ${money(pendingAmount)} | ` +
                `Completed appointments: ${completed} | ` +
                `Pending appointments: ${pendingAppointments}`
            );

        } catch (error) {
            showMessage("reportMessage", "Reports error: " + error.message);
        }
    }

    loadDepartments();
    loadBilling();
    loadReports();
});
