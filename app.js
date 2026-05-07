const path = require("path");
const cors = require("cors");
const express = require("express");
const helmet = require("helmet");
const morgan = require("morgan");
const { env } = require("./config/env");
const { apiRouter } = require("./routes/api");
const { errorHandler, notFound } = require("./middleware/errorHandler");

const app = express();
const allowedOrigins = new Set(env.corsOrigins);

function isSameRequestOrigin(req, origin) {
  const host = req.get("host");
  if (!host) return false;

  const forwardedProtocol = (req.get("x-forwarded-proto") || "").split(",")[0].trim();
  const protocol = forwardedProtocol || req.protocol || "http";
  return origin === `${protocol}://${host}`;
}

function corsOptionsDelegate(req, callback) {
  const origin = req.get("origin");

  if (!origin || origin === "null" || allowedOrigins.has(origin) || isSameRequestOrigin(req, origin)) {
    return callback(null, { credentials: true, origin: true });
  }

  const error = new Error(`CORS blocked origin: ${origin}`);
  error.status = 403;
  return callback(error);
}

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
app.use(cors(corsOptionsDelegate));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

if (env.nodeEnv !== "test") {
  app.use(morgan(env.nodeEnv === "production" ? "combined" : "dev"));
}

app.use("/api", apiRouter);
app.use("/api", notFound);

app.use(express.static(env.publicDir, {
  extensions: ["html"],
  maxAge: env.nodeEnv === "production" ? "1h" : 0
}));

app.get("/", (req, res) => {
  res.sendFile(path.join(env.publicDir, "index.html"));
});

app.get("/admin", (req, res) => {
  res.sendFile(path.join(env.publicDir, "admin.html"));
});

app.use((req, res) => {
  if (req.accepts("html")) {
    return res.status(404).sendFile(path.join(env.publicDir, "index.html"));
  }

  return res.status(404).json({ success: false, error: "Resource not found" });
});

app.use(errorHandler);

module.exports = { app };
