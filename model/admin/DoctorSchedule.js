import mongoose from "mongoose";

const doctorScheduleSchema = new mongoose.Schema(
  {
    date: {
      type: String,
      required: true,
      trim: true, // e.g. "2026-01-01"
    },
    time: {
      type: String,
      required: true,
      default: "ALL DAY",
      trim: true, // e.g. "ALL DAY" or "10:00 AM - 01:00 PM"
    },
    status: {
      type: String,
      required: true,
      default: "Not Available",
      trim: true, // e.g. "Not Available" | "Available"
    },
    doctorName: {
      type: String,
      default: "",
      trim: true,
    },
  },
  {
    timestamps: true,
  },
);

const DoctorSchedule =
  mongoose.models.DoctorSchedule ||
  mongoose.model("DoctorSchedule", doctorScheduleSchema);

export default DoctorSchedule;
