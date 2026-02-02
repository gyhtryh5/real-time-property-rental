const MaintenanceRequest = require("../models/MaintenanceRequest");
const Property = require("../models/Property");

// CREATE MAINTENANCE REQUEST (Tenant)
exports.createRequest = async (req, res) => {
  try {
    const { issueDescription } = req.body;

    if (!req.user || !req.user.id) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    // Ensure user belongs to a property
    const property = await Property.findOne({
      _id: req.user.propertyId,
    });

    if (!property) {
      return res.status(400).json({
        message: "User is not assigned to any property",
      });
    }

    const request = await MaintenanceRequest.create({
      propertyId: property._id,
      userId: req.user.id,
      issueDescription,
    });

    // Emit real-time event
    req.app.get("io").emit("maintenance:create", request);

    res.status(201).json(request);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET REQUESTS FOR A PROPERTY (Owner & Tenant)
exports.getRequestsByProperty = async (req, res) => {
  try {
    const { propertyId } = req.params;

    const requests = await MaintenanceRequest.find({ propertyId })
      .populate("userId", "name email")
      .sort({ createdAt: -1 });

    res.json(requests);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// UPDATE STATUS (Owner / Staff)
exports.updateStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!["pending", "in_progress", "completed"].includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const request = await MaintenanceRequest.findById(id);
    if (!request) {
      return res.status(404).json({ message: "Request not found" });
    }

    request.status = status;

    if (status === "completed") {
      request.resolvedAt = new Date();
    }

    await request.save();

    // Emit real-time update
    req.app.get("io").emit("maintenance:update", request);

    res.json(request);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
