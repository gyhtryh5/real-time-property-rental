const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const roleMiddleware = require('../middleware/roleMiddleware');
const propertyController = require('../controllers/propertyController');
const maintenanceController = require('../controllers/maintenanceController');
const User = require('../models/user');
const Property = require('../models/Property');
const MaintenanceRequest = require('../models/MaintenanceRequest');

function createRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

test('roleMiddleware returns 401 when req.user is missing', () => {
  const middleware = roleMiddleware('owner');
  const req = {};
  const res = createRes();
  let nextCalled = false;

  middleware(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
  assert.deepEqual(res.body, { message: 'Unauthorized' });
});

test('assignTenant requires tenantId', async () => {
  const req = {
    body: {},
    user: { id: 'owner1' },
  };
  const res = createRes();

  await propertyController.assignTenant(req, res);
  assert.equal(res.statusCode, 400);
  assert.deepEqual(res.body, { message: 'tenantId is required' });
});

test('assignTenant rejects assigning non-tenant users', async () => {
  const originalFindById = User.findById;

  User.findById = async () => ({ role: 'owner' });

  const req = {
    body: { tenantId: 'u1' },
    user: { id: 'owner1' },
  };
  const res = createRes();

  try {
    await propertyController.assignTenant(req, res);
    assert.equal(res.statusCode, 400);
    assert.deepEqual(res.body, { message: 'User is not a tenant' });
  } finally {
    User.findById = originalFindById;
  }
});

test('getRequestsByProperty validates property id format', async () => {
  const req = {
    params: { propertyId: 'not-an-object-id' },
    user: { id: 'x', propertyId: 'y', role: 'tenant' },
  };
  const res = createRes();

  await maintenanceController.getRequestsByProperty(req, res);
  assert.equal(res.statusCode, 400);
  assert.deepEqual(res.body, { message: 'Invalid property id' });
});

test('getRequestsByProperty forbids unrelated users', async () => {
  const originalFindById = Property.findById;
  const originalFind = MaintenanceRequest.find;

  const propertyId = new mongoose.Types.ObjectId().toString();
  Property.findById = async () => ({ _id: propertyId, ownerId: new mongoose.Types.ObjectId().toString() });
  MaintenanceRequest.find = () => ({
    populate: () => ({
      sort: async () => [{ _id: 'r1' }],
    }),
  });

  const req = {
    params: { propertyId },
    user: { id: new mongoose.Types.ObjectId().toString(), propertyId: new mongoose.Types.ObjectId().toString(), role: 'tenant' },
  };
  const res = createRes();

  try {
    await maintenanceController.getRequestsByProperty(req, res);
    assert.equal(res.statusCode, 403);
    assert.deepEqual(res.body, { message: 'Access forbidden: insufficient permissions' });
  } finally {
    Property.findById = originalFindById;
    MaintenanceRequest.find = originalFind;
  }
});

test('updateStatus forbids owners from updating requests outside their property', async () => {
  const originalRequestFindById = MaintenanceRequest.findById;
  const originalPropertyFindById = Property.findById;

  const requestDoc = {
    propertyId: new mongoose.Types.ObjectId().toString(),
    status: 'pending',
    resolvedAt: null,
    save: async function save() {
      return this;
    },
  };

  MaintenanceRequest.findById = async () => requestDoc;
  Property.findById = async () => ({ ownerId: new mongoose.Types.ObjectId().toString() });

  const req = {
    params: { id: 'r1' },
    body: { status: 'completed' },
    user: { id: new mongoose.Types.ObjectId().toString(), role: 'owner' },
    app: { get: () => ({ emit: () => {} }) },
  };
  const res = createRes();

  try {
    await maintenanceController.updateStatus(req, res);
    assert.equal(res.statusCode, 403);
    assert.deepEqual(res.body, { message: 'Access forbidden: insufficient permissions' });
  } finally {
    MaintenanceRequest.findById = originalRequestFindById;
    Property.findById = originalPropertyFindById;
  }
});

test('updateStatus clears resolvedAt when moving away from completed', async () => {
  const originalFindById = MaintenanceRequest.findById;
  const originalPropertyFindById = Property.findById;

  const ownerId = new mongoose.Types.ObjectId().toString();
  const requestDoc = {
    propertyId: new mongoose.Types.ObjectId().toString(),
    status: 'completed',
    resolvedAt: new Date('2024-01-01'),
    save: async function save() {
      return this;
    },
  };

  MaintenanceRequest.findById = async () => requestDoc;
  Property.findById = async () => ({ ownerId });

  const req = {
    params: { id: 'r1' },
    body: { status: 'pending' },
    user: { id: ownerId, role: 'owner' },
    app: {
      get: () => ({ emit: () => {} }),
    },
  };
  const res = createRes();

  try {
    await maintenanceController.updateStatus(req, res);
    assert.equal(res.statusCode, 200);
    assert.equal(requestDoc.status, 'pending');
    assert.equal(requestDoc.resolvedAt, null);
  } finally {
    MaintenanceRequest.findById = originalFindById;
    Property.findById = originalPropertyFindById;
  }
});
