import { body, query, param, validationResult } from 'express-validator';

export const validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array().map(err => ({
        field: err.path,
        message: err.msg
      }))
    });
  }
  next();
};

export const signupValidation = [
  body('name')
    .trim()
    .notEmpty().withMessage('Name is required')
    .isLength({ min: 2, max: 50 }).withMessage('Name must be between 2 and 50 characters'),
  body('email')
    .isEmail().withMessage('Please provide a valid email')
    .normalizeEmail(),
  body('mobile')
    .notEmpty().withMessage('Mobile number is required')
    .isMobilePhone('en-IN').withMessage('Please provide a valid Indian mobile number'),
  body('address')
    .trim()
    .notEmpty().withMessage('Address is required')
    .isLength({ max: 500 }).withMessage('Address cannot exceed 500 characters'),
  body('password')
    .notEmpty().withMessage('Password is required')
    .isLength({ min: 6 }).withMessage('Password must be at least 6 characters')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/).withMessage('Password must contain at least one uppercase, one lowercase, and one number'),
  body('dob')
    .optional()
    .isISO8601().withMessage('Date of birth must be a valid date')
    .custom(value => {
      if (new Date(value) > new Date()) {
        throw new Error('Date of birth cannot be in the future');
      }
      return true;
    }),
  body('fcm_token')
    .optional()
    .isString().withMessage('FCM token must be a string'),
  validate
];

export const loginValidation = [
  body('email')
    .optional({ checkFalsy: true })
    .isEmail().withMessage('Please provide a valid email')
    .normalizeEmail(),
  body('mobile')
    .optional({ checkFalsy: true })
    .trim()
    .isMobilePhone('en-IN').withMessage('Please provide a valid Indian mobile number'),
  body('password')
    .isString().withMessage('Password must be a string')
    .bail()
    .notEmpty().withMessage('Password is required'),
  body('fcm_token')
    .optional()
    .isString().withMessage('FCM token must be a string'),
  body().custom((_, { req }) => {
    if (!req.body?.email && !req.body?.mobile) {
      throw new Error('Email or mobile is required');
    }
    return true;
  }),
  validate
];

export const refreshTokenValidation = [
  body('refreshToken')
    .isString().withMessage('Refresh token must be a string')
    .bail()
    .notEmpty().withMessage('Refresh token is required'),
  validate
];

export const updateProfileValidation = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 }).withMessage('Name must be between 2 and 50 characters'),
  body('email')
    .optional()
    .isEmail().withMessage('Please provide a valid email')
    .normalizeEmail(),
  body('mobile')
    .optional()
    .isMobilePhone('en-IN').withMessage('Please provide a valid Indian mobile number'),
  body('address')
    .optional()
    .trim()
    .isLength({ max: 500 }).withMessage('Address cannot exceed 500 characters'),
  body('dob')
    .optional()
    .isISO8601().withMessage('Date of birth must be a valid date'),
  validate
];

export const adminUpdateProfileValidation = [
  body('name')
    .optional()
    .isString().withMessage('Name must be a string')
    .bail()
    .trim()
    .isLength({ min: 2, max: 50 }).withMessage('Name must be between 2 and 50 characters'),
  body('email')
    .optional()
    .isEmail().withMessage('Please provide a valid email')
    .normalizeEmail(),
  body('mobile')
    .optional()
    .isString().withMessage('Mobile number must be a string')
    .bail()
    .trim()
    .isMobilePhone('en-IN').withMessage('Please provide a valid Indian mobile number'),
  body().custom((_, { req }) => {
    const { name, email, mobile } = req.body || {};
    if (name === undefined && email === undefined && mobile === undefined) {
      throw new Error('Provide at least one of name, email or mobile');
    }
    return true;
  }),
  validate
];

export const changePasswordValidation = [
  body('currentPassword')
    .notEmpty().withMessage('Current password is required'),
  body('newPassword')
    .notEmpty().withMessage('New password is required')
    .isLength({ min: 6 }).withMessage('New password must be at least 6 characters')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/).withMessage('New password must contain at least one uppercase, one lowercase, and one number'),
  body('confirmPassword')
    .notEmpty().withMessage('Confirm password is required')
    .custom((value, { req }) => value === req.body.newPassword).withMessage('Passwords do not match'),
  validate
];

export const idParamValidation = [
  param('id')
    .isMongoId().withMessage('Invalid ID format'),
  validate
];

export const paginationValidation = [
  query('page')
    .optional()
    .isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('sort')
    .optional()
    .isIn(['asc', 'desc']).withMessage('Sort must be asc or desc'),
  validate
];