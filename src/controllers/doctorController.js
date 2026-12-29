
const { pool } = require("../config/db");

// Search doctors by specialization
const searchDoctors = async (req, res) => {
    try {
        const { specialization } = req.query;

        let query = `
            SELECT
                u.id,
                u.name,
                u.email,
                d.specialization
            FROM users u
            INNER JOIN doctor_profiles d
                ON u.id = d.user_id
            WHERE u.role = 'DOCTOR'
        `;

        const params = [];

        if (specialization && specialization.trim()) {
            query += " AND d.specialization LIKE ?";
            params.push(`%${specialization.trim()}%`);
        }

        query += " ORDER BY u.name ASC";

        const [doctors] = await pool.execute(query, params);

        return res.status(200).json({
            success: true,
            count: doctors.length,
            doctors
        });

    } catch (error) {
        console.error("Doctor search error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to search doctors"
        });
    }
};


// Get patient profile for an authorized doctor
const getPatientProfile = async (req, res) => {
    try {
        const patientId = Number(req.params.patientId);

        if (!Number.isInteger(patientId) || patientId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid patient ID"
            });
        }

        // Check whether the patient exists
        const [patients] = await pool.execute(
            `SELECT
                u.id,
                u.name,
                u.email,
                p.date_of_birth,
                p.blood_group,
                p.allergies
             FROM users u
             INNER JOIN patient_profiles p
                ON u.id = p.user_id
             WHERE u.id = ? AND u.role = 'PATIENT'`,
            [patientId]
        );

        if (patients.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Patient not found"
            });
        }

        // Check accepted or completed appointment
        const [appointments] = await pool.execute(
            `SELECT id
             FROM appointments
             WHERE patient_id = ?
             AND doctor_id = ?
             AND status IN ('ACCEPTED', 'COMPLETED')
             LIMIT 1`,
            [patientId, req.user.id]
        );

        if (appointments.length === 0) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to view this patient's profile"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Patient profile retrieved successfully",
            patient: patients[0]
        });

    } catch (error) {
        console.error("Get patient profile error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve patient profile"
        });
    }
};


module.exports = {
    searchDoctors,
    getPatientProfile
};
