import colors from "colors";

const methodColors = {
  GET: "green",
  POST: "blue",
  PUT: "yellow",
  DELETE: "red",
};

const logger = (req, res, next) => {
  const color = methodColors[req.method] || "white";
  const message = `LOGGER: ${req.method} ${req.protocol} ${req.url}`;

  console.log(colors[color](message));
  next();
};

export default logger;
