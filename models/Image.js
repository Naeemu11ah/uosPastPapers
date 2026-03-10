const mongoose = require("mongoose");
const currentYear = new Date().getFullYear();

const ImageSchema = new mongoose.Schema({
  subject: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Subject",
    required: true,
  },
  teacher: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Teacher",
    required: true,
  },
  participant: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  year: {
    type: Number,
    required: true,
    min: 2010,
    max: currentYear,
  },
  examType: {
    type: String,
    enum: ["mid", "final"],
    required: true,
  },
  semester: {
    type: Number,
    required: true,
  },
  images: {
    type: [
      {
        url: { type: String, required: true },
        filename: { type: String, required: true },
      },
    ],
    required: true,
    validate: {
      validator: function (arr) {
        return Array.isArray(arr) && arr.length >= 1 && arr.length <= 2;
      },
      message: "Provide 1 or 2 image(s) for the paper",
    },
  },
  pages: {
    type: Number,
    required: true,
    min: 1,
    max: 2,
  },
  dateCreated: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model("Image", ImageSchema);
