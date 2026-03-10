const mongoose = require("mongoose");
const passportLocalMongoose = require("passport-local-mongoose");

const userSchema = new mongoose.Schema({
  //   "username" and "password" will be set unique and automatically for each user by "Passport" library
  name: {
    type: String,
    required: true,
    trim: true,
  },
  department: {
    type: String,
    required: true,
    trim: true,
  },
  profilePic: {
    url: {
      type: String,
      default: function () {
        return this.gender === "male"
          ? "https://res.cloudinary.com/durkwcjdo/image/upload/v1772730610/male_profile_picture_rmruhi.png"
          : "https://res.cloudinary.com/durkwcjdo/image/upload/v1772730610/female_profile_pic_nsxolh.jpg";
      },
    },
    filename: {
      type: String,
    },
  },
  gender: {
    type: String,
    enum: ["male", "female"],
    required: true,
  },
  role: {
    type: String,
    enum: ["user", "admin"],
    default: "user",
  },
  dateCreated: {
    type: Date,
    default: Date.now,
  },
});

// Helper method to check if user is admin
userSchema.methods.isAdmin = function () {
  return this.role === "admin";
};

userSchema.plugin(passportLocalMongoose);
module.exports = mongoose.model("User", userSchema);
