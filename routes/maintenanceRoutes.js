const express = require("express");
const {
  createRequest,
  getRequestsByProperty,
  updateStatus,
} = require("../controllers/maintenanceController");
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");

const router = express.Router();

// Tenant only
router.post("/", authMiddleware, roleMiddleware("tenant"), createRequest);

// All authenticated users
router.get(
  "/property/:propertyId",
  authMiddleware,
  getRequestsByProperty
);

// Owner & Staff only
router.patch(
  "/:id/status",
  authMiddleware,
  roleMiddleware("owner", "staff"),
  updateStatus
);

module.exports = router;
