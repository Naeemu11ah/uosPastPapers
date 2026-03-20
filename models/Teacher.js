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
  // profilePic: {
  //   type: String,
  //   default: function () {
  //     return this.gender === "male"
  //       ? "https://res.cloudinary.com/durkwcjdo/image/upload/v1773388648/assets/g8vziv6thar7b1znvkuq.jpg"
  //       : "https://res.cloudinary.com/durkwcjdo/image/upload/v1773385003/teacher-female-circular-profile-pic_e1wyxy.jpg";
  //   },
  // },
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
