import mongoose from "mongoose";

const termsAndConditionSchema = new mongoose.Schema(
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

const TermsAndCondition =
  mongoose.models.TermsAndCondition ||
  mongoose.model("TermsAndCondition", termsAndConditionSchema);

export default TermsAndCondition;
