import express from "express";
import fs from "fs";
import multer from "multer";
import path from "path";
import {
  getAdminProfile,
  removeAdminProfileImage,
  updateAdminProfile,
  updateAdminProfileImage,
  changeAdminPassword,
} from "../../controller/admin/adminProfileController.js";
import { adminLogin } from "../../controller/user/authController.js";
import { protect } from "../../middleware/authMiddleware.js";
import { authorizeAdmin } from "../../middleware/authorizationMiddleware.js";
import { uploadProfileImage } from "../../middleware/uploadMiddleware.js";
import {
  getAdminUsers,
  deleteAdminUser,
} from "../../controller/admin/adminUserController.js";
import {
  getDoctorSchedules,
  createDoctorSchedule,
  updateDoctorSchedule,
  deleteDoctorSchedule,
} from "../../controller/admin/adminDoctorScheduleController.js";
import {
  getAdminNotifications,
  sendBroadcastNotification,
  sendCustomNotification,
} from "../../controller/admin/adminNotificationController.js";
import {
  getAdminTermsAndConditions,
  upsertAdminTermsAndConditions,
} from "../../controller/admin/adminTermsController.js";
import {
  getAdminAboutUs,
  upsertAdminAboutUs,
} from "../../controller/admin/adminAboutUsController.js";
import {
  getAppointments,
  updateAppointmentStatus,
  bookAppointment,
} from "../../controller/admin/adminAppointmentController.js";
import {
  getAdminDoctors,
  createAdminDoctor,
  updateAdminDoctor,
  deleteAdminDoctor,
} from "../../controller/admin/adminDoctorController.js";
import {
  getAdminBanners,
  createAdminBanner,
  updateAdminBanner,
  deleteAdminBanner,
} from "../../controller/admin/adminBannerController.js";
import {
  getAdminTips,
  createAdminTip,
  updateAdminTip,
  deleteAdminTip,
} from "../../controller/admin/adminTipController.js";
import {
  getAdminGallery,
  createAdminGallery,
  updateAdminGallery,
  deleteAdminGallery,
} from "../../controller/admin/adminGalleryController.js";
import {
  getAdminVideos,
  createAdminVideo,
  updateAdminVideo,
  deleteAdminVideo,
} from "../../controller/admin/adminVideoController.js";
import {
  getAdminImageGuides,
  createAdminImageGuide,
  updateAdminImageGuide,
  deleteAdminImageGuide,
} from "../../controller/admin/adminImageGuideController.js";
import { getAdminPayments } from "../../controller/admin/adminPaymentController.js";
import {
  getAdminFaqs,
  createAdminFaq,
  updateAdminFaq,
  deleteAdminFaq,
} from "../../controller/admin/adminFaqController.js";
import {
  getAdminPrivacyPolicy,
  upsertAdminPrivacyPolicy,
} from "../../controller/admin/adminPrivacyPolicyController.js";
import {
  getAdminTodayAppointments,
  updateTodayAppointmentStatus,
  updateTodayAppointmentDetails,
  addTodayAppointmentPrescription,
  deleteAppointmentNextVisit,
} from "../../controller/admin/adminTodayAppointmentController.js";
import { getAdminRevisitAppointments } from "../../controller/admin/adminRevisitAppointmentController.js";
import { getAdminDashboardStats } from "../../controller/admin/adminDashboardController.js";
import {
  createQuery,
  getAdminQueries,
  deleteAdminQuery,
} from "../../controller/admin/adminQueryController.js";
import {
  getSlots,
  seedSlots,
  createSlot,
  deleteSlot,
} from "../../controller/admin/adminSlotController.js";
import {
  adminUpdateProfileValidation,
  loginValidation,
} from "../../validators/authValidator.js";

const router = express.Router();

const bannerUploadDir = path.resolve("uploads/banners");
fs.mkdirSync(bannerUploadDir, { recursive: true });

const bannerUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, bannerUploadDir),
    filename: (_req, file, cb) => {
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      const ext = path.extname(file.originalname || "").toLowerCase();
      cb(null, `banner-${uniqueSuffix}${ext}`);
    },
  }),
});
const tipUploadDir = path.resolve("uploads/tips");
fs.mkdirSync(tipUploadDir, { recursive: true });

const tipUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, tipUploadDir),
    filename: (_req, file, cb) => {
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      const ext = path.extname(file.originalname || "").toLowerCase();
      cb(null, `tip-${uniqueSuffix}${ext}`);
    },
  }),
});
const videoUploadDir = path.resolve("uploads/videos");
fs.mkdirSync(videoUploadDir, { recursive: true });

const videoUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, videoUploadDir),
    filename: (_req, file, cb) => {
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      const ext = path.extname(file.originalname || "").toLowerCase();
      cb(null, `video-${uniqueSuffix}${ext}`);
    },
  }),
});
const imageGuideUploadDir = path.resolve("uploads/image-guides");
fs.mkdirSync(imageGuideUploadDir, { recursive: true });

const imageGuideUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, imageGuideUploadDir),
    filename: (_req, file, cb) => {
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      const ext = path.extname(file.originalname || "").toLowerCase();
      cb(null, `guide-${uniqueSuffix}${ext}`);
    },
  }),
  fileFilter: (_req, file, cb) => {
    const allowed = ["image/jpeg", "image/jpg", "image/png"];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only JPG, JPEG, and PNG images are allowed"));
    }
  },
});
const galleryUploadDir = path.resolve("uploads/gallery");
fs.mkdirSync(galleryUploadDir, { recursive: true });

const galleryUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, galleryUploadDir),
    filename: (_req, file, cb) => {
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      const ext = path.extname(file.originalname || "").toLowerCase();
      cb(null, `gallery-${uniqueSuffix}${ext}`);
    },
  }),
});
const notificationUploadDir = path.resolve("uploads/notifications");
fs.mkdirSync(notificationUploadDir, { recursive: true });

const notificationUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, notificationUploadDir),
    filename: (_req, file, cb) => {
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      const ext = path.extname(file.originalname || "").toLowerCase();
      cb(null, `notif-${uniqueSuffix}${ext}`);
    },
  }),
});
const appointmentUploadDir = path.resolve("uploads/appointments");
fs.mkdirSync(appointmentUploadDir, { recursive: true });

const appointmentUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, appointmentUploadDir),
    filename: (_req, file, cb) => {
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      const ext = path.extname(file.originalname || "").toLowerCase();
      cb(null, `appointment-${uniqueSuffix}${ext}`);
    },
  }),
});
const prescriptionUploadDir = path.resolve("uploads/prescriptions");
fs.mkdirSync(prescriptionUploadDir, { recursive: true });

const prescriptionUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, prescriptionUploadDir),
    filename: (_req, file, cb) => {
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      const ext = path.extname(file.originalname || "").toLowerCase();
      cb(null, `prescription-${uniqueSuffix}${ext}`);
    },
  }),
});
router.post("/login", loginValidation, adminLogin);

// Bina token ke users get karne ke liye `router.use(protect, authorizeAdmin)` ke upar rakhein
router.get("/dashboard-stats", getAdminDashboardStats);
router.get("/users", getAdminUsers);
router.delete("/users/:id", deleteAdminUser);
router.get("/appointments", getAppointments);
router.post(
  "/appointments",
  appointmentUpload.array("photos", 10),
  bookAppointment,
);
router.patch("/appointments/:id/status", updateAppointmentStatus);
router.get("/doctor-schedules", getDoctorSchedules);
router.post("/doctor-schedules", createDoctorSchedule);
router.put("/doctor-schedules/:id", updateDoctorSchedule);
router.delete("/doctor-schedules/:id", deleteDoctorSchedule);
router.get("/doctors", getAdminDoctors);
router.post("/doctors", createAdminDoctor);
router.put("/doctors/:id", updateAdminDoctor);
router.delete("/doctors/:id", deleteAdminDoctor);
router.get("/banners", getAdminBanners);
router.post("/banners", bannerUpload.single("image"), createAdminBanner);
router.put("/banners/:id", bannerUpload.single("image"), updateAdminBanner);
router.delete("/banners/:id", deleteAdminBanner);
router.get("/tips", getAdminTips);
router.post("/tips", tipUpload.single("image"), createAdminTip);
router.put("/tips/:id", tipUpload.single("image"), updateAdminTip);
router.delete("/tips/:id", deleteAdminTip);
router.get("/videos", getAdminVideos);
router.post("/videos", videoUpload.single("image"), createAdminVideo);
router.put("/videos/:id", videoUpload.single("image"), updateAdminVideo);
router.delete("/videos/:id", deleteAdminVideo);
router.get("/image-guides", getAdminImageGuides);
router.get("/gallery", getAdminGallery);
router.post("/gallery", galleryUpload.single("image"), createAdminGallery);
router.put("/gallery/:id", galleryUpload.single("image"), updateAdminGallery);
router.delete("/gallery/:id", deleteAdminGallery);
router.get("/terms-and-conditions", getAdminTermsAndConditions);
router.put("/terms-and-conditions", upsertAdminTermsAndConditions);
router.post("/terms-and-conditions", upsertAdminTermsAndConditions);
router.get("/revisit-appointments", getAdminRevisitAppointments);
router.get("/about-us", getAdminAboutUs);
router.put("/about-us", upsertAdminAboutUs);
router.post("/about-us", upsertAdminAboutUs);
router.post(
  "/image-guides",
  imageGuideUpload.array("images", 3),
  createAdminImageGuide,
);
router.put(
  "/image-guides/:id",
  imageGuideUpload.array("images", 3),
  updateAdminImageGuide,
);
router.delete("/image-guides/:id", deleteAdminImageGuide);
router.get("/payments", getAdminPayments);
router.get("/notifications", getAdminNotifications);
router.post(
  "/notifications/send",
  notificationUpload.single("image"),
  sendBroadcastNotification,
);
router.post(
  "/notifications/custom",
  notificationUpload.single("image"),
  sendCustomNotification,
);
router.get("/faqs", getAdminFaqs);
router.post("/faqs", createAdminFaq);
router.put("/faqs/:id", updateAdminFaq);
router.delete("/faqs/:id", deleteAdminFaq);

router.get("/privacy-policy", getAdminPrivacyPolicy);
router.put("/privacy-policy", upsertAdminPrivacyPolicy);
router.post("/privacy-policy", upsertAdminPrivacyPolicy);
router.get("/today-appointments", getAdminTodayAppointments);
router.put("/today-appointments/:id", updateTodayAppointmentDetails);
router.put("/today-appointments/:id/status", updateTodayAppointmentStatus);
router.post(
  "/today-appointments/:id/prescription",
  prescriptionUpload.array("files", 10),
  addTodayAppointmentPrescription,
);
router.delete(
  "/today-appointments/:id/next-visit",
  deleteAppointmentNextVisit,
);
router.get("/queries", getAdminQueries);
router.post("/queries", createQuery);
router.delete("/queries/:id", deleteAdminQuery);
router.get("/slots", getSlots);
router.post("/slots/seed", seedSlots);
router.post("/slots", createSlot);
router.delete("/slots/:id", deleteSlot);
router.use(protect, authorizeAdmin);

router.get("/profile", getAdminProfile);
router.put("/profile", updateAdminProfile);
router.put("/profile/password", changeAdminPassword);
router.put("/profile/image", uploadProfileImage, updateAdminProfileImage);
router.delete("/profile/image", removeAdminProfileImage);

export default router;
