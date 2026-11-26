const errorHandler = (err, req, res, next) => {
  console.error(err.stack);
  res.status(400).json({ msg: "Internal Server Error" });
};

export default errorHandler;
