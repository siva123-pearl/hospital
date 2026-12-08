
// TODO: Implement this controller's validated business logic.
// Keep authorization checks in route middleware and enforce record ownership
// inside queries before returning or modifying patient data.

exports.notImplemented = (req, res) => {
  res.status(501).json({
    success: false,
    message: "This module has not been implemented yet."
  });
};
