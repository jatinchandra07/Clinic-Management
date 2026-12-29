const { pool: db } = require("../config/db");
const fs = require("fs/promises");
const path = require("path");

const uploadDirectory = path.join(
  process.cwd(),
  "uploads",
  "reports"
);

// 1. Upload medical report
const uploadReport = async (req, res) => {
  try {
    const { title } = req.body;

    if (!title || !title.trim()) {
      if (req.file) {
        await fs.unlink(req.file.path).catch(() => {});
      }

      return res.status(400).json({
        message: "Report title is required.",
      });
    }

    if (!req.file) {
      return res.status(400).json({
        message: "Please select a report file.",
      });
    }

    const [result] = await db.execute(
      `INSERT INTO medical_reports
       (patient_id, title, file_path, original_filename, mime_type, file_size)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        title.trim(),
        req.file.filename,
        req.file.originalname,
        req.file.mimetype,
        req.file.size,
      ]
    );

    return res.status(201).json({
      message: "Medical report uploaded successfully.",
      report: {
        id: result.insertId,
        title: title.trim(),
        original_filename: req.file.originalname,
        mime_type: req.file.mimetype,
        file_size: req.file.size,
      },
    });
  } catch (error) {
    // Remove uploaded file if database insertion fails
    if (req.file) {
      await fs.unlink(req.file.path).catch(() => {});
    }

    console.error("Upload report error:", error);

    return res.status(500).json({
      message: "Failed to upload medical report.",
    });
  }
};

// 2. Get all reports belonging to logged-in patient
const getReports = async (req, res) => {
  try {
    const [reports] = await db.execute(
      `SELECT id, title, original_filename, mime_type,
              file_size, created_at
       FROM medical_reports
       WHERE patient_id = ?
       ORDER BY created_at DESC`,
      [req.user.id]
    );

    return res.status(200).json({
      count: reports.length,
      reports,
    });
  } catch (error) {
    console.error("Get reports error:", error);

    return res.status(500).json({
      message: "Failed to retrieve medical reports.",
    });
  }
};

// 3. Download a patient's own report
const downloadReport = async (req, res) => {
  try {
    const reportId = Number(req.params.id);

    if (!Number.isInteger(reportId) || reportId <= 0) {
      return res.status(400).json({
        message: "Invalid report ID.",
      });
    }

    const [reports] = await db.execute(
      `SELECT file_path, original_filename
       FROM medical_reports
       WHERE id = ? AND patient_id = ?`,
      [reportId, req.user.id]
    );

    if (reports.length === 0) {
      return res.status(404).json({
        message: "Medical report not found.",
      });
    }

    // Use only the stored filename, never a user-supplied path
    const safeFilename = path.basename(reports[0].file_path);
    const filePath = path.join(uploadDirectory, safeFilename);

    try {
      await fs.access(filePath);
    } catch {
      return res.status(404).json({
        message: "Report file not found on the server.",
      });
    }

    return res.download(
      filePath,
      reports[0].original_filename
    );
  } catch (error) {
    console.error("Download report error:", error);

    return res.status(500).json({
      message: "Failed to download medical report.",
    });
  }
};

// 4. Delete report and its physical file
const deleteReport = async (req, res) => {
  try {
    const reportId = Number(req.params.id);

    if (!Number.isInteger(reportId) || reportId <= 0) {
      return res.status(400).json({
        message: "Invalid report ID.",
      });
    }

    const [reports] = await db.execute(
      `SELECT file_path
       FROM medical_reports
       WHERE id = ? AND patient_id = ?`,
      [reportId, req.user.id]
    );

    if (reports.length === 0) {
      return res.status(404).json({
        message: "Medical report not found.",
      });
    }

    const safeFilename = path.basename(reports[0].file_path);
    const filePath = path.join(uploadDirectory, safeFilename);

    await db.execute(
      `DELETE FROM medical_reports
       WHERE id = ? AND patient_id = ?`,
      [reportId, req.user.id]
    );

    // Delete physical file after successful database deletion
    await fs.unlink(filePath).catch((error) => {
      if (error.code !== "ENOENT") {
        console.error("Could not delete report file:", error);
      }
    });

    return res.status(200).json({
      message: "Medical report deleted successfully.",
    });
  } catch (error) {
    console.error("Delete report error:", error);

    return res.status(500).json({
      message: "Failed to delete medical report.",
    });
  }
};

module.exports = {
  uploadReport,
  getReports,
  downloadReport,
  deleteReport,
};