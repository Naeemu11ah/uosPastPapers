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
          ? "https://res.cloudinary.com/durkwcjdo/image/upload/v1773388648/assets/g8vziv6thar7b1znvkuq.jpg"
          : "https://res.cloudinary.com/durkwcjdo/image/upload/v1773385003/teacher-female-circular-profile-pic_e1wyxy.jpg";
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
