import mongoose from "mongoose";

const slotSchema = new mongoose.Schema(
  {
    slotId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    label: {
      type: String,
      required: true,
      trim: true,
    },
    session: {
      type: String,
      required: true,
      trim: true,
    },
    order: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
    collection: "slots",
  },
);

const Slot = mongoose.models.Slot || mongoose.model("Slot", slotSchema);

export default Slot;
