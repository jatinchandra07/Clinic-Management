
const nodemailer = require("nodemailer");

// Escape dynamic values before inserting them into HTML emails
const escapeHtml = (value) => {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
};


// Create Gmail SMTP transporter
const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465,

    auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
    }
});


// Common email sender
const sendEmail = async ({ to, subject, html }) => {
    try {
        if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
            console.error("Email configuration is missing.");
            return false;
        }

        if (!to) {
            console.error("Recipient email address is missing.");
            return false;
        }

        await transporter.sendMail({
            from: process.env.EMAIL_FROM || process.env.SMTP_USER,
            to,
            subject,
            html
        });

        console.log(`Email sent successfully to ${to}`);
        return true;

    } catch (error) {
        console.error("Email sending failed:", error.message);
        return false;
    }
};


// 1. Notify doctor about a new appointment request
const sendNewAppointmentEmail = async ({
    doctorEmail,
    doctorName,
    patientName,
    appointmentDate,
    reason
}) => {
    const safeDoctorName = escapeHtml(doctorName);
    const safePatientName = escapeHtml(patientName);
    const safeAppointmentDate = escapeHtml(appointmentDate);
    const safeReason = escapeHtml(reason);

    return sendEmail({
        to: doctorEmail,
        subject: "New Appointment Request - Clinic Management",

        html: `
            <div style="font-family: Arial, sans-serif; line-height: 1.6;">
                <h2>Hello Dr. ${safeDoctorName},</h2>

                <p>You have received a new appointment request.</p>

                <h3>Appointment Details</h3>

                <p><strong>Patient:</strong> ${safePatientName}</p>

                <p><strong>Appointment Date:</strong>
                    ${safeAppointmentDate}
                </p>

                <p><strong>Reason:</strong> ${safeReason}</p>

                <p>Please log in to the Clinic Management system
                to review this appointment.</p>

                <p>Regards,<br>
                Clinic Management Team</p>
            </div>
        `
    });
};


// 2. Notify patient when doctor accepts or rejects appointment
const sendAppointmentStatusEmail = async ({
    patientEmail,
    patientName,
    doctorName,
    appointmentDate,
    status
}) => {
    const accepted = status === "ACCEPTED";

    const safePatientName = escapeHtml(patientName);
    const safeDoctorName = escapeHtml(doctorName);
    const safeAppointmentDate = escapeHtml(appointmentDate);

    const statusText = accepted ? "Accepted" : "Rejected";

    return sendEmail({
        to: patientEmail,
        subject: `Appointment ${statusText} - Clinic Management`,

        html: `
            <div style="font-family: Arial, sans-serif; line-height: 1.6;">
                <h2>Hello ${safePatientName},</h2>

                <p>Your appointment request has been
                <strong>${statusText.toLowerCase()}</strong>.</p>

                <h3>Appointment Details</h3>

                <p><strong>Doctor:</strong> Dr. ${safeDoctorName}</p>

                <p><strong>Appointment Date:</strong>
                    ${safeAppointmentDate}
                </p>

                <p><strong>Status:</strong> ${statusText}</p>

                <p>Thank you for using Clinic Management.</p>

                <p>Regards,<br>
                Clinic Management Team</p>
            </div>
        `
    });
};


module.exports = {
    sendNewAppointmentEmail,
    sendAppointmentStatusEmail
};
