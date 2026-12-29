
const express = require("express");
const router = express.Router();

const {
    getProfile,
    updateProfile
} = require("../controllers/patientController");

const authenticate = require("../middleware/authMiddleware");
const authorizeRole = require("../middleware/roleMiddleware");

router.get(
    "/profile",
    authenticate,
    authorizeRole("PATIENT"),
    getProfile
);

router.put(
    "/profile",
    authenticate,
    authorizeRole("PATIENT"),
    updateProfile
);

module.exports = router;