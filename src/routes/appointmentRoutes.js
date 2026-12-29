
const express = require("express");
const router = express.Router();

const authenticate = require("../middleware/authMiddleware");
const authorizeRole = require("../middleware/roleMiddleware");

const {
    createAppointment,
    getAppointments,
    acceptAppointment,
    rejectAppointment,
    completeAppointment
} = require("../controllers/appointmentController");

const {
    addNote,
    getNotes
} = require("../controllers/noteController");

// All appointment routes require authentication
router.use(authenticate);

// Patient and doctor can list their own appointments
router.get("/", getAppointments);

// Patient can request an appointment
router.post(
    "/",
    authorizeRole("PATIENT"),
    createAppointment
);

// Only doctors can manage appointment statuses
router.patch(
    "/:id/accept",
    authorizeRole("DOCTOR"),
    acceptAppointment
);

router.patch(
    "/:id/reject",
    authorizeRole("DOCTOR"),
    rejectAppointment
);

router.patch(
    "/:id/complete",
    authorizeRole("DOCTOR"),
    completeAppointment
);

// Doctor adds notes; patient and doctor can read notes
router.post(
    "/:id/notes",
    authorizeRole("DOCTOR"),
    addNote
);

router.get("/:id/notes", getNotes);

module.exports = router;
