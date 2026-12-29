
const express = require("express");
const router = express.Router();

const {
    register,
    login
} = require("../controllers/authController");

const authenticate = require("../middleware/authMiddleware");

// Public routes
router.post("/register", register);
router.post("/login", login);

// Protected test route
router.get("/me", authenticate, (req, res) => {
    res.status(200).json({
        success: true,
        message: "Authenticated user",
        user: req.user
    });
});

module.exports = router;
