import mongoose from "mongoose";

const aboutUsSchema = new mongoose.Schema(
  {
    content: {
      type: String,
      required: true,
      default: "",
    },
  },
  {
    timestamps: true,
  },
);

const AboutUs =
  mongoose.models.AboutUs || mongoose.model("AboutUs", aboutUsSchema);

export default AboutUs;
