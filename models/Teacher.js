const mongoose = require("mongoose");

const TeacherSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  department: {
    type: String,
    required: true,
    trim: true,
    minlength: [3],
  },
  gender: {
    type: String,
    enum: ["male", "female"],
    required: true,
  },
  profilePic: {
    type: String,
    default: function () {
      return this.gender === "male"
        ? "https://res.cloudinary.com/durkwcjdo/image/upload/v1772730610/male_profile_picture_rmruhi.png"
        : "https://res.cloudinary.com/durkwcjdo/image/upload/v1772730610/female_profile_pic_nsxolh.jpg";
    },
  },
  participant: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  dateCreated: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("Teacher", TeacherSchema);
