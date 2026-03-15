const Property = require("../models/Property");
const User = require("../models/user");

// CREATE PROPERTY (Owner only)
exports.createProperty = async (req, res) => {
  try {
    const { name, address } = req.body;

    const property = await Property.create({
      name,
      address,
      ownerId: req.user.id,
    });

    // Assign property to owner
    await User.findByIdAndUpdate(req.user.id, { propertyId: property._id });

    res.status(201).json(property);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET PROPERTIES (All users)
exports.getProperties = async (req, res) => {
  try {
    const properties = await Property.find().populate("ownerId", "name email");
    res.json(properties);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// GET SINGLE PROPERTY
exports.getPropertyById = async (req, res) => {
  try {
    const property = await Property.findById(req.params.id).populate(
      "ownerId",
      "name email"
    );

    if (!property) {
      return res.status(404).json({ message: "Property not found" });
    }

    res.json(property);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.assignTenant = async (req, res) => {
  try {
    const { tenantId } = req.body;

    if (!tenantId) {
      return res.status(400).json({ message: "tenantId is required" });
    }

    const tenant = await User.findById(tenantId);
    if (!tenant) {
      return res.status(404).json({ message: "Tenant not found" });
    }

    if (tenant.role !== "tenant") {
      return res.status(400).json({ message: "User is not a tenant" });
    }

    // Check if requester is owner of a property
    const property = await Property.findOne({ ownerId: req.user.id });
    if (!property) {
      return res.status(403).json({ message: "You are not an owner of any property" });
    }

    tenant.propertyId = property._id;
    await tenant.save();

    res.json({ message: "Tenant assigned successfully", propertyId: property._id });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
