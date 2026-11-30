import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import crypto from "node:crypto";
import { generateImages, enhancePrompt } from "./gemini.js";

const app = express();
const port = Number(process.env.PORT || 10000);
const maxPromptChars = Number(process.env.MAX_PROMPT_CHARS || 4000);
const maxRequests = Number(process.env.MAX_REQUESTS_PER_MINUTE || 20);
const allowedOrigins = (process.env.ALLOWED_ORIGINS || "")
  .split(",").map((s) => s.trim()).filter(Boolean);

app.disable("x-powered-by");
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors({
  origin(origin, callback) {
    // Allow server-to-server and command-line health checks without Origin.
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes("*") || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error("Origin is not allowed by CORS."));
  },
  methods: ["GET", "POST", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));
app.use(express.json({ limit: "12mb" }));

const buckets = new Map();
app.use((req, res, next) => {
  const key = req.ip || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const current = buckets.get(key) || { start: now, count: 0 };
  if (now - current.start >= 60_000) {
    current.start = now;
    current.count = 0;
  }
  current.count += 1;
  buckets.set(key, current);
  if (current.count > maxRequests) {
    return res.status(429).json({ error: "Too many requests. Please wait a minute and try again." });
  }
  next();
});

function requireAdmin(req, res, next) {
  const configured = process.env.ADMIN_TOKEN;
  if (!configured) return res.status(503).json({ error: "Admin token is not configured on the server." });
  const supplied = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const a = Buffer.from(supplied);
  const b = Buffer.from(configured);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ error: "Unauthorized." });
  }
  next();
}

function cleanPrompt(value) {
  if (typeof value !== "string" || !value.trim()) {
    const err = new Error("Please enter an image prompt.");
    err.status = 400;
    throw err;
  }
  const prompt = value.trim();
  if (prompt.length > maxPromptChars) {
    const err = new Error(`Prompt must be ${maxPromptChars} characters or fewer.`);
    err.status = 400;
    throw err;
  }
  return prompt;
}

app.get("/health", (_req, res) => {
  res.json({ status: "healthy", service: "AJ AI STUDIO Gemini backend" });
});

app.get("/v1/config/public", (_req, res) => {
  res.json({
    models: [{ id: process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image", label: "Gemini Flash Image" }],
    capabilities: ["text_to_image", "prompt_enhancement"],
    provider: "Google Gemini"
  });
});

app.get("/v1/admin/status", requireAdmin, (_req, res) => {
  res.json({
    provider: "Google Gemini",
    imageModel: process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image",
    textModel: process.env.GEMINI_TEXT_MODEL || "gemini-3.8-flash",
    apiKeyConfigured: Boolean(process.env.GEMINI_API_KEY)
  });
});

app.post("/v1/images/generations", async (req, res, next) => {
  try {
    const prompt = cleanPrompt(req.body?.prompt);
    const negative_prompt = typeof req.body?.negative_prompt === "string"
      ? req.body.negative_prompt.slice(0, 1000) : "";
    const style = typeof req.body?.style === "string" ? req.body.style.slice(0, 80) : "";
    const aspect_ratio = typeof req.body?.aspect_ratio === "string" ? req.body.aspect_ratio.slice(0, 10) : "1:1";
    const resolution = ["standard", "high", "ultra"].includes(req.body?.resolution) ? req.body.resolution : "standard";
    const n = Math.max(1, Math.min(Number(req.body?.n) || 1, 4));
    const result = await generateImages({ prompt, negative_prompt, style, aspect_ratio, resolution, n });
    res.json(result);
  } catch (error) { next(error); }
});

app.post("/v1/prompts/enhance", async (req, res, next) => {
  try {
    const prompt = cleanPrompt(req.body?.prompt);
    res.json(await enhancePrompt(prompt));
  } catch (error) { next(error); }
});

// This starter backend deliberately rejects image editing/background-removal routes
// rather than pretending that an unsupported operation succeeded.
app.post("/v1/tools/:tool", (_req, res) => {
  res.status(501).json({
    error: "This tool is not implemented in the Gemini starter backend yet. Text-to-image and prompt enhancement are available."
  });
});

app.use((err, _req, res, _next) => {
  const status = Number(err.status) || (String(err.message || "").includes("CORS") ? 403 : 500);
  const message = status >= 500
    ? (status === 502 || status === 503 ? err.message : "Server error. Check backend logs for details.")
    : err.message;
  res.status(status).json({ error: message });
});

app.listen(port, () => {
  console.log(`AJ AI STUDIO Gemini backend listening on port ${port}`);
});
