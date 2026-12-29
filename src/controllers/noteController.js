
const { pool } = require("../config/db");


// Validate appointment ID
const isValidAppointmentId = (id) => {
    return (
        /^\d+$/.test(String(id)) &&
        Number.isSafeInteger(Number(id)) &&
        Number(id) > 0
    );
};


// 1. Add doctor note
const addNote = async (req, res) => {
    const appointmentId = Number(req.params.id);
    const { note } = req.body;

    if (!isValidAppointmentId(req.params.id)) {
        return res.status(400).json({
            success: false,
            message: "Invalid appointment ID"
        });
    }

    if (
        typeof note !== "string" ||
        !note.trim()
    ) {
        return res.status(400).json({
            success: false,
            message: "Doctor note is required"
        });
    }

    if (note.trim().length > 5000) {
        return res.status(400).json({
            success: false,
            message: "Doctor note cannot exceed 5000 characters"
        });
    }

    let connection;

    try {
        connection = await pool.getConnection();

        await connection.beginTransaction();

        // Verify appointment belongs to authenticated doctor
        const [appointments] = await connection.execute(
            `SELECT id, status
             FROM appointments
             WHERE id = ? AND doctor_id = ?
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

        // Notes can only be added to accepted appointments
        if (appointments[0].status !== "ACCEPTED") {
            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "Notes can only be added to accepted appointments"
            });
        }

        // Insert one note per appointment
        await connection.execute(
            `INSERT INTO doctor_notes
             (appointment_id, doctor_id, note)
             VALUES (?, ?, ?)`,
            [appointmentId, req.user.id, note.trim()]
        );

        await connection.commit();

        return res.status(201).json({
            success: true,
            message: "Doctor note added successfully"
        });

    } catch (error) {

        if (connection) {
            try {
                await connection.rollback();
            } catch (rollbackError) {
                console.error(
                    "Note transaction rollback error:",
                    rollbackError.message
                );
            }
        }

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                success: false,
                message: "A note already exists for this appointment"
            });
        }

        console.error("Add note error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to add doctor note"
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
};


// 2. Read appointment notes
const getNotes = async (req, res) => {
    if (!isValidAppointmentId(req.params.id)) {
        return res.status(400).json({
            success: false,
            message: "Invalid appointment ID"
        });
    }

    const appointmentId = Number(req.params.id);

    try {
        // Verify that authenticated user is an appointment participant
        const [appointments] = await pool.execute(
            `SELECT id
             FROM appointments
             WHERE id = ?
               AND (
                   patient_id = ?
                   OR doctor_id = ?
               )
               AND status IN ('ACCEPTED', 'COMPLETED')`,
            [appointmentId, req.user.id, req.user.id]
        );

        if (appointments.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Appointment not found or access denied"
            });
        }

        // Fetch notes only after authorization
        const [notes] = await pool.execute(
            `SELECT
                n.id,
                n.appointment_id,
                n.doctor_id,
                u.name AS doctor_name,
                n.note,
                n.created_at
             FROM doctor_notes n
             INNER JOIN users u ON n.doctor_id = u.id
             WHERE n.appointment_id = ?`,
            [appointmentId]
        );

        return res.status(200).json({
            success: true,
            count: notes.length,
            notes
        });

    } catch (error) {
        console.error("Get notes error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch doctor notes"
        });
    }
};


module.exports = {
    addNote,
    getNotes
};
