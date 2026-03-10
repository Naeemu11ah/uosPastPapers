/**
 * Script to set a user as admin
 * Usage: node scripts/setAdmin.js <username>
 * Example: node scripts/setAdmin.js "adminNaeem@993"
 */

if (process.env.NODE_ENV != "production") {
  require("dotenv").config();
}

const mongoose = require("mongoose");
const User = require("../models/user");

async function setAdmin(username) {
  try {
    // Connect to MongoDB
    await mongoose.connect("mongodb://localhost:27017/UOSPastPapers");
    console.log("Connected to MongoDB");

    // Find and update the user
    const user = await User.findOneAndUpdate(
      { username },
      { role: "admin" },
      { new: true },
    );

    if (user) {
      console.log(`✅ User "${username}" is now an admin!`);
      console.log(`User:`, {
        username: user.username,
        role: user.role,
        name: user.name,
      });
    } else {
      console.log(`❌ User "${username}" not found`);
    }

    process.exit(0);
  } catch (err) {
    console.error("Error:", err.message);
    process.exit(1);
  }
}

// Get username from command line arguments
const username = process.argv[2];
if (!username) {
  console.error("Usage: node scripts/setAdmin.js <username>");
  process.exit(1);
}

setAdmin(username);
