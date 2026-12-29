const express = require("express");
const router = express.Router();

const authenticate = require("../middleware/authMiddleware");
const authorizeRole = require("../middleware/roleMiddleware");

const {
    searchDoctors,
    getPatientProfile
} = require("../controllers/doctorController");

// Search doctors
router.get("/", authenticate, searchDoctors);

// Get patient profile (Doctor only)
router.get(
    "/patients/:patientId/profile",
    authenticate,
    authorizeRole("DOCTOR"),
    getPatientProfile
);

module.exports = router;