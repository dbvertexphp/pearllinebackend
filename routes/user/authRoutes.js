import express from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { login, logout, refreshAuthToken, signup } from '../../controller/user/authController.js';
import { createQuery, getAdminQueries } from '../../controller/admin/adminQueryController.js';
import { getSlots, seedSlots } from '../../controller/admin/adminSlotController.js';
import { bookAppointment, getAppointments } from '../../controller/admin/adminAppointmentController.js';
import { protect } from '../../middleware/authMiddleware.js';
import {
  loginValidation,
  refreshTokenValidation,
  signupValidation
} from '../../validators/authValidator.js';

const router = express.Router();

const appointmentUploadDir = path.resolve('uploads/appointments');
fs.mkdirSync(appointmentUploadDir, { recursive: true });

const appointmentUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, appointmentUploadDir),
    filename: (_req, file, cb) => {
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      const ext = path.extname(file.originalname || '').toLowerCase();
      cb(null, `appointment-${uniqueSuffix}${ext}`);
    },
  }),
});

router.post('/signup', signupValidation, signup);
router.post('/login', loginValidation, login);
router.post('/refresh-token', refreshTokenValidation, refreshAuthToken);
router.post('/logout/:userId', protect, logout);
router.post('/queries', createQuery);
router.get('/queries', getAdminQueries);
router.get('/slots', getSlots);
router.post('/slots/seed', seedSlots);
router.get('/appointments', getAppointments);
router.post('/appointments', appointmentUpload.array('photos', 10), bookAppointment);
router.post('/appointments/book', appointmentUpload.array('photos', 10), bookAppointment);

export default router;