export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ 
        success: false, 
        message: 'Not authenticated' 
      });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ 
        success: false, 
        message: `Role '${req.user.role}' is not authorized to access this resource. Required roles: ${roles.join(', ')}` 
      });
    }
    next();
  };
};

export const authorizePatient = authorize('patient');
export const authorizeDoctor = authorize('doctor');
export const authorizeAdmin = authorize('admin');
export const authorizeDoctorOrAdmin = authorize('doctor', 'admin');