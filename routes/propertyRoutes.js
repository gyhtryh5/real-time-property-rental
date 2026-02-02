const express = require("express");
const { createProperty, getProperties, getPropertyById } = require("../controllers/propertyController");
const authMiddleware = require("../middleware/authMiddleware");
const roleMiddleware = require("../middleware/roleMiddleware");
const { assignTenant } = require("../controllers/propertyController");
const router = express.Router();

// Owner only
router.post("/", authMiddleware, roleMiddleware("owner"), createProperty);

// All authenticated users
router.get("/", authMiddleware, getProperties);
router.get("/:id", authMiddleware, getPropertyById);

router.post("/assign-tenant", authMiddleware,roleMiddleware("owner"),assignTenant);
module.exports = router;
