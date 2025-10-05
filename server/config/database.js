const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';
    const dbName = process.env.MONGODB_DBNAME || 'Flight';

    await mongoose.connect(mongoUri, {
      dbName,
    });

    console.log(`MongoDB Connected successfully to db ${dbName}`);
  } catch (error) {
    console.error('Database connection error:', error);
    process.exit(1);
  }
};

module.exports = connectDB;
