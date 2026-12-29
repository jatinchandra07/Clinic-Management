const express = require("express");
const router = express.Router();

const authenticate = require("../middleware/authMiddleware");
const authorizeRole = require("../middleware/roleMiddleware");

const {
    addNote,
    getNotes
} = require("../controllers/noteController");

router.use(authenticate);

router.post(
    "/:id",
    authorizeRole("DOCTOR"),
    addNote
);

router.get(
    "/:id",
    authorizeRole("PATIENT", "DOCTOR"),
    getNotes
);

module.exports = router;