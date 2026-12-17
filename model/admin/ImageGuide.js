import mongoose from "mongoose";

const imageGuideSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    images: {
      type: [String],
      required: true,
      default: [],
    },
  },
  {
    timestamps: true,
  },
);

const ImageGuide =
  mongoose.models.ImageGuide || mongoose.model("ImageGuide", imageGuideSchema);

export default ImageGuide;
