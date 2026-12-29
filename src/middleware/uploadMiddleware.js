
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const fsp = require("fs/promises");
const crypto = require("crypto");

const uploadDirectory = path.join(
    process.cwd(),
    "uploads",
    "reports"
);

fs.mkdirSync(uploadDirectory, { recursive: true });

const allowedTypes = {
    ".pdf": {
        mime: "application/pdf",
        signature: (buffer) =>
            buffer.subarray(0, 5).toString() === "%PDF-"
    },
    ".jpg": {
        mime: "image/jpeg",
        signature: (buffer) =>
            buffer[0] === 0xff &&
            buffer[1] === 0xd8 &&
            buffer[2] === 0xff
    },
    ".jpeg": {
        mime: "image/jpeg",
        signature: (buffer) =>
            buffer[0] === 0xff &&
            buffer[1] === 0xd8 &&
            buffer[2] === 0xff
    },
    ".png": {
        mime: "image/png",
        signature: (buffer) =>
            buffer.subarray(0, 8).equals(
                Buffer.from([
                    0x89, 0x50, 0x4e, 0x47,
                    0x0d, 0x0a, 0x1a, 0x0a
                ])
            )
    }
};

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDirectory);
    },

    filename: (req, file, cb) => {
        const extension = path.extname(file.originalname).toLowerCase();

        cb(null, `${crypto.randomUUID()}${extension}`);
    }
});

const upload = multer({
    storage,

    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 1
    },

    fileFilter: (req, file, cb) => {
        const extension = path.extname(file.originalname).toLowerCase();
        const type = allowedTypes[extension];

        if (!type || file.mimetype !== type.mime) {
            return cb(new Error(
                "Only PDF, JPG, JPEG and PNG files are allowed."
            ));
        }

        cb(null, true);
    }
});

// Verify actual file contents after upload
const validateFileSignature = async (file) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const type = allowedTypes[extension];

    const handle = await fsp.open(file.path, "r");

    try {
        const buffer = Buffer.alloc(8);
        const { bytesRead } = await handle.read(buffer, 0, 8, 0);

        return bytesRead >= 8 && type.signature(buffer);
    } finally {
        await handle.close();
    }
};

const handleReportUpload = (req, res, next) => {
    upload.single("report")(req, res, async (error) => {
        if (error) {
            if (error instanceof multer.MulterError) {
                if (error.code === "LIMIT_FILE_SIZE") {
                    return res.status(400).json({
                        success: false,
                        message: "File size cannot exceed 5 MB."
                    });
                }

                return res.status(400).json({
                    success: false,
                    message: error.message
                });
            }

            return res.status(400).json({
                success: false,
                message: error.message
            });
        }

        if (!req.file) {
            return next();
        }

        try {
            const isValid = await validateFileSignature(req.file);

            if (!isValid) {
                await fsp.unlink(req.file.path).catch(() => {});

                return res.status(400).json({
                    success: false,
                    message: "File content does not match its extension."
                });
            }

            next();
        } catch (validationError) {
            await fsp.unlink(req.file.path).catch(() => {});

            console.error(
                "File validation error:",
                validationError.message
            );

            return res.status(400).json({
                success: false,
                message: "Unable to validate uploaded file."
            });
        }
    });
};

module.exports = handleReportUpload;
