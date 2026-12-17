import Appointment from "../../model/admin/Appointment.js";
import { catchAsync } from "../../middleware/errorHandler.js";

function formatShortDate(dateVal) {
  if (!dateVal) return "";
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return String(dateVal);
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }); // e.g. "14 Aug 2025"
}

function formatDateTimeDisplay(doc) {
  const datePart =
    doc.dateLabel ||
    (doc.appointmentDate ? formatShortDate(doc.appointmentDate) : "");
  const timePart = doc.timeSlot || "";
  if (datePart && timePart) return `${datePart} | ${timePart}`;
  return datePart || timePart || "";
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// GET /api/admin/revisit-appointments?search=&page=1&limit=10
export const getAdminRevisitAppointments = catchAsync(async (req, res) => {
  const search = String(req.query.search || "").trim();
  const page = Math.max(1, parseInt(String(req.query.page || "1"), 10) || 1);
  const limit = Math.max(
    1,
    parseInt(String(req.query.limit || "10"), 10) || 10,
  );

  const filter = {
    $or: [{ isRevisit: true }, { nextVisit: { $ne: null } }],
  };

  if (search) {
    const regex = new RegExp(escapeRegex(search), "i");
    filter.$and = [
      {
        $or: [
          { code: regex },
          { patientName: regex },
          { problem: regex },
          { status: regex },
          { dateLabel: regex },
          { timeSlot: regex },
        ],
      },
    ];
  }

  const total = await Appointment.countDocuments(filter);
  const docs = await Appointment.find(filter)
    .sort({ appointmentDate: -1, createdAt: -1, _id: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .lean();

  const data = docs.map((doc, idx) => {
    const fallbackCode = `#${String(544 - ((page - 1) * limit + idx)).padStart(5, "0")}`;
    return {
      id: doc._id.toString(),
      code: doc.code || fallbackCode,
      patientId: doc.patientId || "",
      patientName: doc.patientName || doc.name || "Unknown User",
      dateTime: formatDateTimeDisplay(doc),
      problem: doc.problem || "",
      status: doc.status || "Visited",
      nextVisit: doc.nextVisit ? formatShortDate(doc.nextVisit) : "",
    };
  });

  return res.status(200).json({
    success: true,
    data,
    appointments: data,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
});
