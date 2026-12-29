const express = require("express");
const router = express.Router();

const authenticate = require("../middleware/authMiddleware");
const authorizeRole = require("../middleware/roleMiddleware");
const handleReportUpload = require("../middleware/uploadMiddleware");

const {
  uploadReport,
  getReports,
  downloadReport,
  deleteReport,
} = require("../controllers/reportController");

// All report APIs require patient authentication
router.use(authenticate);
router.use(authorizeRole("PATIENT"));

router.post("/", handleReportUpload, uploadReport);
router.get("/", getReports);
router.get("/:id/download", downloadReport);
router.delete("/:id", deleteReport);

module.exports = router;