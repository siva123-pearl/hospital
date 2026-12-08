
document.addEventListener("DOMContentLoaded", () => {
    const patientSelect = document.getElementById("patientSelect");
    const billItems = document.getElementById("billItems");
    const discountInput = document.getElementById("discount");
    const taxInput = document.getElementById("tax");
    const paymentMethod = document.getElementById("paymentMethod");
    const message = document.getElementById("billingMessage");

    const money = value => Number(value || 0).toFixed(2);

    function getToken() {
        return sessionStorage.getItem("medicareToken");
    }

    function showMessage(text, isError = false) {
        message.textContent = text;
        message.style.color = isError ? "red" : "green";
    }

    function getTotals() {
        const descriptions = [
            ...billItems.querySelectorAll(".item-description")
        ];

        const amounts = [
            ...billItems.querySelectorAll(".item-amount")
        ];

        const items = descriptions.map((input, index) => ({
            description: input.value.trim(),
            amount: Number(amounts[index].value)
        }));

        const subtotal = items.reduce(
            (sum, item) => sum + (
                Number.isFinite(item.amount) ? item.amount : 0
            ),
            0
        );

        const discount = Math.max(0, Number(discountInput.value) || 0);
        const tax = Math.max(0, Number(taxInput.value) || 0);
        const total = subtotal - discount + tax;

        document.getElementById("subtotal").textContent = money(subtotal);
        document.getElementById("discountDisplay").textContent = money(discount);
        document.getElementById("taxDisplay").textContent = money(tax);
        document.getElementById("total").textContent = money(total);

        return { items, subtotal, discount, tax, total };
    }

    async function loadPatients() {
        try {
            const response = await fetch("/api/patients", {
                headers: {
                    Authorization: `Bearer ${getToken()}`
                }
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(data.message || "Unable to load patients");
            }

            patientSelect.innerHTML =
                '<option value="">Select Patient</option>';

            data.patients.forEach(patient => {
                const option = document.createElement("option");

                option.value = patient._id;
                option.textContent =
                    `${patient.user?.name || "Unknown Patient"} (${patient.patientId})`;

                patientSelect.appendChild(option);
            });

            if (data.patients.length === 0) {
                patientSelect.innerHTML =
                    '<option value="">No patients registered</option>';
            }

        } catch (error) {
            patientSelect.innerHTML =
                '<option value="">Unable to load patients</option>';

            showMessage(error.message, true);
        }
    }

    function addItem() {
        const item = document.createElement("div");
        item.className = "bill-item";

        const description = document.createElement("input");
        description.className = "item-description";
        description.placeholder = "Description";
        description.required = true;

        const amount = document.createElement("input");
        amount.className = "item-amount";
        amount.type = "number";
        amount.min = "0";
        amount.step = "0.01";
        amount.placeholder = "Amount (₹)";
        amount.required = true;

        const remove = document.createElement("button");
        remove.type = "button";
        remove.textContent = "Remove";

        remove.addEventListener("click", () => {
            item.remove();
            getTotals();
        });

        item.append(description, amount, remove);
        billItems.appendChild(item);
    }

    document.getElementById("addItemButton")
        .addEventListener("click", addItem);

    billItems.addEventListener("input", getTotals);
    discountInput.addEventListener("input", getTotals);
    taxInput.addEventListener("input", getTotals);

    document.getElementById("createBillButton")
        .addEventListener("click", async () => {
            try {
                if (!getToken()) {
                    throw new Error("Please log in again.");
                }

                if (!patientSelect.value) {
                    throw new Error("Please select a patient.");
                }

                const totals = getTotals();

                if (
                    totals.items.length === 0 ||
                    totals.items.some(item =>
                        !item.description ||
                        !Number.isFinite(item.amount) ||
                        item.amount <= 0
                    )
                ) {
                    throw new Error(
                        "Enter a description and positive amount for every item."
                    );
                }

                if (totals.discount > totals.subtotal) {
                    throw new Error("Discount cannot exceed subtotal.");
                }

                const appointment =
                    document.getElementById("appointmentId").value.trim();

                const method = paymentMethod.value;

                const payload = {
                    patient: patientSelect.value,
                    items: totals.items,
                    discount: totals.discount,
                    tax: totals.tax
                };

                if (appointment) {
                    payload.appointment = appointment;
                }

                const response = await fetch("/api/billing", {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${getToken()}`
                    },
                    body: JSON.stringify(payload)
                });

                const data = await response.json();

                if (!response.ok || !data.success) {
                    throw new Error(
                        data.message || "Bill creation failed."
                    );
                }

                let savedBill = data.bill;

                // Record payment only after it has actually been received.
                if (method) {
                    const paymentResponse = await fetch(
                        `/api/billing/${data.bill._id}/payment`,
                        {
                            method: "PATCH",
                            headers: {
                                "Content-Type": "application/json",
                                Authorization: `Bearer ${getToken()}`
                            },
                            body: JSON.stringify({
                                paymentStatus: "paid",
                                paymentMethod: method
                            })
                        }
                    );

                    const paymentData = await paymentResponse.json();

                    if (!paymentResponse.ok || !paymentData.success) {
                        throw new Error(
                            "Bill created, but payment update failed. Check the bill before retrying."
                        );
                    }

                    savedBill = paymentData.bill;
                }

                showMessage("Bill created successfully!");
                showReceipt(savedBill);

            } catch (error) {
                showMessage(error.message, true);
            }
        });

    function showReceipt(bill) {
        const receipt = document.getElementById("receiptContent");

        const patientName =
            patientSelect.selectedOptions[0]?.textContent || "Patient";

        receipt.replaceChildren();

        const details = [
            `Bill Number: ${bill.billId}`,
            `Patient: ${patientName}`,
            `Subtotal: ₹${money(bill.subtotal)}`,
            `Discount: ₹${money(bill.discount)}`,
            `Tax: ₹${money(bill.tax)}`,
            `Total: ₹${money(bill.total)}`,
            `Payment Status: ${bill.paymentStatus}`,
            `Payment Method: ${bill.paymentMethod || "Not paid"}`
        ];

        details.forEach(detail => {
            const paragraph = document.createElement("p");
            paragraph.textContent = detail;
            receipt.appendChild(paragraph);
        });

        const heading = document.createElement("h3");
        heading.textContent = "Bill Items";
        receipt.appendChild(heading);

        bill.items.forEach(item => {
            const paragraph = document.createElement("p");

            paragraph.textContent =
                `${item.description}: ₹${money(item.amount)}`;

            receipt.appendChild(paragraph);
        });
    }

    getTotals();
    loadPatients();
});
