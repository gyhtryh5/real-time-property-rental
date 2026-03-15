const mongoose = require("mongoose");

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI);
    console.log(`MongoDB Connected: ${conn.connection.host}`);
    return true;
  } catch (error) {
    console.error(`Error: ${error.message}`);

    if (process.env.DB_OPTIONAL === "true") {
      console.warn("Starting server without database connection because DB_OPTIONAL=true");
      return false;
    }

    process.exit(1);
  }
};

module.exports = connectDB;
