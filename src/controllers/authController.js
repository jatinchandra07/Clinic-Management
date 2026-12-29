
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { pool } = require("../config/db");

// Generate JWT token
const generateToken = (user) => {
    return jwt.sign(
        {
            id: user.id,
            role: user.role
        },
        process.env.JWT_SECRET,
        {
            expiresIn: process.env.JWT_EXPIRES_IN || "1d"
        }
    );
};

// Register patient or doctor
const register = async (req, res) => {
    const { name, email, password, role, specialization } = req.body;

    let connection;

    try {
        // Validate required fields
        if (!name || !email || !password || !role) {
            return res.status(400).json({
                success: false,
                message: "Name, email, password and role are required"
            });
        }

        const normalizedRole = role.toUpperCase();
        const normalizedEmail = email.trim().toLowerCase();

        if (!["PATIENT", "DOCTOR"].includes(normalizedRole)) {
            return res.status(400).json({
                success: false,
                message: "Role must be PATIENT or DOCTOR"
            });
        }

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid email address"
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 8 characters"
            });
        }

        if (normalizedRole === "DOCTOR" &&
            (!specialization || !specialization.trim())) {
            return res.status(400).json({
                success: false,
                message: "Doctor specialization is required"
            });
        }

        connection = await pool.getConnection();
        await connection.beginTransaction();

        // Check existing email
        const [existingUsers] = await connection.execute(
            "SELECT id FROM users WHERE email = ?",
            [normalizedEmail]
        );

        if (existingUsers.length > 0) {
            await connection.rollback();

            return res.status(409).json({
                success: false,
                message: "Email is already registered"
            });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 12);

        // Create user
        const [userResult] = await connection.execute(
            `INSERT INTO users (name, email, password, role)
             VALUES (?, ?, ?, ?)`,
            [name.trim(), normalizedEmail, hashedPassword, normalizedRole]
        );

        const userId = userResult.insertId;

        // Create corresponding profile
        if (normalizedRole === "PATIENT") {
            await connection.execute(
                "INSERT INTO patient_profiles (user_id) VALUES (?)",
                [userId]
            );
        } else {
            await connection.execute(
                `INSERT INTO doctor_profiles
                 (user_id, specialization)
                 VALUES (?, ?)`,
                [userId, specialization.trim()]
            );
        }

        await connection.commit();

        const user = {
            id: userId,
            name: name.trim(),
            email: normalizedEmail,
            role: normalizedRole
        };

        const token = generateToken(user);

        return res.status(201).json({
            success: true,
            message: "Registration successful",
            token,
            user
        });

    } catch (error) {
        if (connection) {
            await connection.rollback();
        }

        console.error("Registration error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Registration failed"
        });
    } finally {
        if (connection) {
            connection.release();
        }
    }
};

// Login
const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        const [users] = await pool.execute(
            `SELECT id, name, email, password, role
             FROM users
             WHERE email = ?`,
            [normalizedEmail]
        );

        if (users.length === 0) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        const user = users[0];

        const isPasswordValid = await bcrypt.compare(
            password,
            user.password
        );

        if (!isPasswordValid) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        const token = generateToken(user);

        return res.status(200).json({
            success: true,
            message: "Login successful",
            token,
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role
            }
        });

    } catch (error) {
        console.error("Login error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Login failed"
        });
    }
};

module.exports = {
    register,
    login
};