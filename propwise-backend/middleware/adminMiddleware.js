export const requireAdmin = (req, res, next) => {
  // Check if the user's role is exactly 'admin'
  if (req.user && req.user.role === 'admin') {
    next(); // Access granted, proceed to the controller
  } else {
    // Access denied
    res.status(403).json({ message: 'Access denied. Admin privileges required.' });
  }
};