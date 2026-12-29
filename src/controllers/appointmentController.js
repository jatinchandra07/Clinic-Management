
const { pool } = require("../config/db");

const {
    sendNewAppointmentEmail,
    sendAppointmentStatusEmail
} = require("../services/emailService");


// Safely send email without affecting the appointment operation
const sendNotificationSafely = async (emailFunction, emailData) => {
    try {
        await emailFunction(emailData);
    } catch (error) {
        console.error("Appointment notification error:", error.message);
    }
};


// Validate appointment date in YYYY-MM-DD HH:mm:ss format (IST)
const isValidFutureAppointmentDate = (appointmentDate) => {
    if (typeof appointmentDate !== "string") {
        return false;
    }

    const datePattern =
        /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/;

    const match = appointmentDate.match(datePattern);

    if (!match) {
        return false;
    }

    const [, y, mo, d, h, mi, s] = match;

    const [year, month, day, hour, minute, second] =
        [y, mo, d, h, mi, s].map(Number);

    // Reject unrealistic years
    if (year < 1000 || year > 9999) {
        return false;
    }

    // Validate actual calendar date and time
    const check = new Date(Date.UTC(
        year,
        month - 1,
        day,
        hour,
        minute,
        second
    ));

    const validDate =
        check.getUTCFullYear() === year &&
        check.getUTCMonth() === month - 1 &&
        check.getUTCDate() === day &&
        check.getUTCHours() === hour &&
        check.getUTCMinutes() === minute &&
        check.getUTCSeconds() === second;

    if (!validDate) {
        return false;
    }

    // Interpret the appointment time as Indian Standard Time
    const appointmentInstant = new Date(
        `${appointmentDate.replace(" ", "T")}+05:30`
    );

    return (
        !Number.isNaN(appointmentInstant.getTime()) &&
        appointmentInstant > new Date()
    );
};


// 1. Patient requests an appointment
const createAppointment = async (req, res) => {
    try {
        const { doctor_id, appointment_date, reason } = req.body;

        // Validate doctor ID
        const validDoctorId =
            (typeof doctor_id === "number" ||
                (typeof doctor_id === "string" &&
                    /^\d+$/.test(doctor_id))) &&
            Number.isSafeInteger(Number(doctor_id)) &&
            Number(doctor_id) > 0;

        if (!validDoctorId) {
            return res.status(400).json({
                success: false,
                message: "Invalid doctor ID"
            });
        }

        // Validate reason
        if (
            typeof reason !== "string" ||
            !reason.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Appointment reason is required"
            });
        }

        // Validate appointment date
        if (!isValidFutureAppointmentDate(appointment_date)) {
            return res.status(400).json({
                success: false,
                message: "Provide a valid future appointment date in YYYY-MM-DD HH:mm:ss format (IST)"
            });
        }

        // Get doctor and patient details
        const [users] = await pool.execute(
            `SELECT
                d.id AS doctor_id,
                d.name AS doctor_name,
                d.email AS doctor_email,
                p.name AS patient_name
             FROM users d
             INNER JOIN users p ON p.id = ?
             WHERE d.id = ?
               AND d.role = 'DOCTOR'
               AND p.role = 'PATIENT'`,
            [req.user.id, Number(doctor_id)]
        );

        if (users.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Doctor not found"
            });
        }

        const userDetails = users[0];

        // Create appointment
        const [result] = await pool.execute(
            `INSERT INTO appointments
             (patient_id, doctor_id, appointment_date, reason)
             VALUES (?, ?, ?, ?)`,
            [
                req.user.id,
                Number(doctor_id),
                appointment_date,
                reason.trim()
            ]
        );

        // Notify doctor after successful insertion
        await sendNotificationSafely(sendNewAppointmentEmail, {
            doctorEmail: userDetails.doctor_email,
            doctorName: userDetails.doctor_name,
            patientName: userDetails.patient_name,
            appointmentDate: appointment_date,
            reason: reason.trim()
        });

        return res.status(201).json({
            success: true,
            message: "Appointment requested successfully",
            appointment_id: result.insertId,
            status: "REQUESTED"
        });

    } catch (error) {
        console.error("Create appointment error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to create appointment"
        });
    }
};


// 2. List appointments of authenticated user
const getAppointments = async (req, res) => {
    try {
        let query;
        let params;

        if (req.user.role === "PATIENT") {
            query = `
                SELECT
                    a.id,
                    a.appointment_date,
                    a.reason,
                    a.status,
                    a.created_at,
                    d.id AS doctor_id,
                    d.name AS doctor_name,
                    dp.specialization
                FROM appointments a
                INNER JOIN users d ON a.doctor_id = d.id
                INNER JOIN doctor_profiles dp ON dp.user_id = d.id
                WHERE a.patient_id = ?
                ORDER BY a.appointment_date DESC
            `;

            params = [req.user.id];

        } else if (req.user.role === "DOCTOR") {
            query = `
                SELECT
                    a.id,
                    a.appointment_date,
                    a.reason,
                    a.status,
                    a.created_at,
                    p.id AS patient_id,
                    p.name AS patient_name
                FROM appointments a
                INNER JOIN users p ON a.patient_id = p.id
                WHERE a.doctor_id = ?
                ORDER BY a.appointment_date DESC
            `;

            params = [req.user.id];

        } else {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to view appointments"
            });
        }

        const [appointments] = await pool.execute(query, params);

        return res.status(200).json({
            success: true,
            count: appointments.length,
            appointments
        });

    } catch (error) {
        console.error("Get appointments error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch appointments"
        });
    }
};


// 3. Update appointment status
const updateAppointmentStatus = async (req, res, newStatus) => {
    const appointmentId = Number(req.params.id);

    if (
        !Number.isSafeInteger(appointmentId) ||
        appointmentId <= 0
    ) {
        return res.status(400).json({
            success: false,
            message: "Invalid appointment ID"
        });
    }

    let connection;

    try {
        connection = await pool.getConnection();

        await connection.beginTransaction();

        // Lock appointment row and get notification details
        const [appointments] = await connection.execute(
            `SELECT
                a.id,
                a.status,
                a.appointment_date,
                p.name AS patient_name,
                p.email AS patient_email,
                d.name AS doctor_name
             FROM appointments a
             INNER JOIN users p ON p.id = a.patient_id
             INNER JOIN users d ON d.id = a.doctor_id
             WHERE a.id = ? AND a.doctor_id = ?
             FOR UPDATE`,
            [appointmentId, req.user.id]
        );

        if (appointments.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: "Appointment not found or not assigned to you"
            });
        }

        const appointment = appointments[0];

        // Accept or reject only requested appointments
        if (
            appointment.status !== "REQUESTED" &&
            (newStatus === "ACCEPTED" || newStatus === "REJECTED")
        ) {
            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "Only requested appointments can be accepted or rejected"
            });
        }

        // Complete only accepted appointments with doctor notes
        if (newStatus === "COMPLETED") {
            if (appointment.status !== "ACCEPTED") {
                await connection.rollback();

                return res.status(400).json({
                    success: false,
                    message: "Only accepted appointments can be completed"
                });
            }

            const [notes] = await connection.execute(
                `SELECT id
                 FROM doctor_notes
                 WHERE appointment_id = ? AND doctor_id = ?`,
                [appointmentId, req.user.id]
            );

            if (notes.length === 0) {
                await connection.rollback();

                return res.status(400).json({
                    success: false,
                    message: "Add doctor notes before completing the appointment"
                });
            }
        }

        // Update appointment status
        await connection.execute(
            `UPDATE appointments
             SET status = ?
             WHERE id = ?`,
            [newStatus, appointmentId]
        );

        // Commit before attempting email
        await connection.commit();

        connection.release();
        connection = null;

        // Notify patient only for accepted or rejected appointments
        if (newStatus === "ACCEPTED" || newStatus === "REJECTED") {
            await sendNotificationSafely(sendAppointmentStatusEmail, {
                patientEmail: appointment.patient_email,
                patientName: appointment.patient_name,
                doctorName: appointment.doctor_name,
                appointmentDate: appointment.appointment_date,
                status: newStatus
            });
        }

        return res.status(200).json({
            success: true,
            message: `Appointment ${newStatus.toLowerCase()} successfully`,
            appointment_id: appointmentId,
            status: newStatus
        });

    } catch (error) {
        if (connection) {
            try {
                await connection.rollback();
            } catch (rollbackError) {
                console.error(
                    "Transaction rollback error:",
                    rollbackError.message
                );
            }
        }

        console.error("Update appointment error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to update appointment"
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
};


// 4. Accept appointment
const acceptAppointment = (req, res) =>
    updateAppointmentStatus(req, res, "ACCEPTED");


// 5. Reject appointment
const rejectAppointment = (req, res) =>
    updateAppointmentStatus(req, res, "REJECTED");


// 6. Complete appointment
const completeAppointment = (req, res) =>
    updateAppointmentStatus(req, res, "COMPLETED");


// Export controllers
module.exports = {
    createAppointment,
    getAppointments,
    acceptAppointment,
    rejectAppointment,
    completeAppointment
};