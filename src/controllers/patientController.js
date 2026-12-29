
const { pool } = require("../config/db");

// Get authenticated patient's profile
const getProfile = async (req, res) => {
    try {
        const [profiles] = await pool.execute(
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
            [req.user.id]
        );

        if (profiles.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Patient profile not found"
            });
        }

        return res.status(200).json({
            success: true,
            profile: profiles[0]
        });

    } catch (error) {
        console.error("Get profile error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch patient profile"
        });
    }
};


// Update authenticated patient's profile (Partial Update)
const updateProfile = async (req, res) => {
    try {
        const { date_of_birth, blood_group, allergies } = req.body;

        const allowedBloodGroups = [
            "A+", "A-", "B+", "B-",
            "AB+", "AB-", "O+", "O-"
        ];

        const updates = [];
        const values = [];

        // Validate and update date of birth
        if (date_of_birth !== undefined) {

            if (date_of_birth === null || date_of_birth === "") {
                updates.push("date_of_birth = ?");
                values.push(null);

            } else {
                if (typeof date_of_birth !== "string") {
                    return res.status(400).json({
                        success: false,
                        message: "Date of birth must be a string in YYYY-MM-DD format"
                    });
                }

                const datePattern = /^\d{4}-\d{2}-\d{2}$/;

                if (!datePattern.test(date_of_birth)) {
                    return res.status(400).json({
                        success: false,
                        message: "Use YYYY-MM-DD date format"
                    });
                }

                const [year, month, day] = date_of_birth.split("-").map(Number);

                const parsedDate = new Date(Date.UTC(year, month - 1, day));

                const validDate =
                    parsedDate.getUTCFullYear() === year &&
                    parsedDate.getUTCMonth() === month - 1 &&
                    parsedDate.getUTCDate() === day;

                if (!validDate || parsedDate > new Date()) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid date of birth"
                    });
                }

                updates.push("date_of_birth = ?");
                values.push(date_of_birth);
            }
        }

        // Validate and update blood group
        if (blood_group !== undefined) {

            if (blood_group === null || blood_group === "") {
                updates.push("blood_group = ?");
                values.push(null);

            } else {
                if (typeof blood_group !== "string") {
                    return res.status(400).json({
                        success: false,
                        message: "Blood group must be a string"
                    });
                }

                const normalizedBloodGroup = blood_group.trim().toUpperCase();

                if (!allowedBloodGroups.includes(normalizedBloodGroup)) {
                    return res.status(400).json({
                        success: false,
                        message: "Invalid blood group"
                    });
                }

                updates.push("blood_group = ?");
                values.push(normalizedBloodGroup);
            }
        }

        // Validate and update allergies
        if (allergies !== undefined) {

            if (allergies !== null && typeof allergies !== "string") {
                return res.status(400).json({
                    success: false,
                    message: "Allergies must be a string or null"
                });
            }

            if (typeof allergies === "string" && allergies.length > 1000) {
                return res.status(400).json({
                    success: false,
                    message: "Allergies cannot exceed 1000 characters"
                });
            }

            updates.push("allergies = ?");
            values.push(
                allergies === null || allergies.trim() === ""
                    ? null
                    : allergies.trim()
            );
        }

        // No fields provided
        if (updates.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Please provide at least one field to update"
            });
        }

        // Build dynamic SQL query
        const query = `
            UPDATE patient_profiles
            SET ${updates.join(", ")}
            WHERE user_id = ?
        `;

        values.push(req.user.id);

        const [result] = await pool.execute(query, values);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Patient profile not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Patient profile updated successfully"
        });

    } catch (error) {
        console.error("Update profile error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Unable to update patient profile"
        });
    }
};


module.exports = {
    getProfile,
    updateProfile
};