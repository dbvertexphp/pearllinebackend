import mongoose from "mongoose";

const appointmentSchema = new mongoose.Schema(
  {
    mysqlId: {
      type: Number,
      index: true,
      sparse: true,
    },
    bookingNumber: {
      type: Number,
      unique: true,
      sparse: true,
    },
    code: {
      type: String,
      default: "",
      trim: true,
      index: true,
    },
    user_id: {
      type: Number,
      default: null,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    patientName: {
      type: String,
      default: "",
      trim: true,
    },
    phoneNumber: {
      type: String,
      default: "",
      trim: true,
    },
    email: {
      type: String,
      default: "",
      trim: true,
      lowercase: true,
    },
    date: {
      type: String,
      required: true,
      trim: true,
    },
    appointmentDate: {
      type: Date,
      default: null,
      index: true,
    },
    dateLabel: {
      type: String,
      default: "",
      trim: true,
    },
    timeSlot: {
      type: String,
      default: "",
      trim: true,
    },
    time_slot_id: {
      type: String,
      default: "",
      trim: true,
    },
    services: {
      type: [String],
      default: [],
    },
    serviceIds: {
      type: [String],
      default: [],
    },
    problem: {
      type: String,
      default: "",
      trim: true,
    },
    description: {
      type: String,
      default: "",
      trim: true,
    },
    photos: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      default: "1",
      trim: true,
    },
    visitCount: {
      type: Number,
      default: 0,
    },
    isRevisit: {
      type: Boolean,
      default: false,
    },
    next_visited_date: {
      type: String,
      default: "",
      trim: true,
    },
    next_visited_time: {
      type: String,
      default: "",
      trim: true,
    },
    prescriptions: {
      type: [
        {
          medicineName: { type: String, default: "", trim: true },
          medicineDose: { type: String, default: "", trim: true },
          medicineTime: { type: String, default: "", trim: true },
        },
      ],
      default: [],
    },
    remark: {
      type: String,
      default: "",
      trim: true,
    },
    prescriptionFiles: {
      type: [String],
      default: [],
    },
    image_id: {
      type: Number,
      default: null,
    },
    thank_you_sent: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  },
);

const Appointment =
  mongoose.models.Appointment ||
  mongoose.model("Appointment", appointmentSchema);

export default Appointment;
