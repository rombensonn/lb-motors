const crypto = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");

const cors = require("cors");
const dotenv = require("dotenv");
const express = require("express");
const rateLimit = require("express-rate-limit");

dotenv.config({ path: path.join(__dirname, "..", ".env") });

const app = express();
const PORT = Number(process.env.PORT || 3000);
const PUBLIC_DIR = path.join(__dirname, "..", "public");
const LEADS_FILE = path.join(__dirname, "leads.json");
const PHONE_REGEXP = /^\+7\d{10}$/;
const allowedOrigins = (process.env.ALLOWED_ORIGIN || "http://localhost:3000,http://127.0.0.1:3000")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

let writeQueue = Promise.resolve();

app.disable("x-powered-by");
app.set("trust proxy", 1);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
        return;
      }

      callback(new Error("CORS_ORIGIN_DENIED"));
    },
    methods: ["GET", "POST"],
    allowedHeaders: ["Content-Type"]
  })
);
app.use(express.json({ limit: "32kb" }));
app.use(express.static(PUBLIC_DIR, { extensions: ["html"] }));

const leadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  handler(req, res) {
    res.status(429).json({
      ok: false,
      error: "Слишком много заявок с этого IP. Попробуйте позже или позвоните нам."
    });
  }
});

function sanitizeText(value, maxLength = 1000) {
  return String(value || "")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

function normalizePhone(value) {
  let digits = String(value || "").replace(/\D/g, "");

  if (digits.startsWith("8")) {
    digits = `7${digits.slice(1)}`;
  }

  if (digits.startsWith("9")) {
    digits = `7${digits}`;
  }

  if (digits.startsWith("77") && digits.length > 11) {
    digits = digits.slice(1);
  }

  return digits.length === 11 && digits.startsWith("7") ? `+${digits}` : "";
}

function formatPhone(phone) {
  const digits = phone.replace(/\D/g, "").slice(1);
  return `+7 ${digits.slice(0, 3)} ${digits.slice(3, 6)}-${digits.slice(6, 8)}-${digits.slice(8, 10)}`;
}

function getClientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];

  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }

  return req.ip || req.socket.remoteAddress || "unknown";
}

function validateLead(body) {
  const honeypot = sanitizeText(body.website, 200);

  if (honeypot) {
    return { ok: true, honeypot: true };
  }

  const name = sanitizeText(body.name, 100);
  const phone = normalizePhone(body.phone);
  const service = sanitizeText(body.service, 120);
  const comment = sanitizeText(body.comment, 1000);
  const source = sanitizeText(body.source, 120) || "Unknown form";
  const consent = body.consent === true || body.consent === "true" || body.consent === "on";
  const errors = [];

  if (name.length < 2 || name.length > 100) {
    errors.push("Укажите имя от 2 до 100 символов.");
  }

  if (!PHONE_REGEXP.test(phone)) {
    errors.push("Укажите телефон в российском формате.");
  }

  if (!consent) {
    errors.push("Нужно согласие на обработку персональных данных.");
  }

  if (errors.length > 0) {
    return { ok: false, error: errors.join(" ") };
  }

  return {
    ok: true,
    lead: {
      id: crypto.randomUUID(),
      name,
      phone,
      service,
      comment,
      source,
      createdAt: new Date().toISOString()
    }
  };
}

async function readLeads() {
  try {
    const content = await fs.readFile(LEADS_FILE, "utf8");
    const parsed = JSON.parse(content);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if (error.code === "ENOENT") {
      return [];
    }

    throw error;
  }
}

function saveLead(lead) {
  writeQueue = writeQueue.then(async () => {
    const leads = await readLeads();
    leads.push(lead);
    await fs.writeFile(LEADS_FILE, `${JSON.stringify(leads, null, 2)}\n`, "utf8");
  });

  return writeQueue;
}

async function sendTelegramNotification(lead) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;

  if (!token || !chatId) {
    return;
  }

  const createdAt = new Intl.DateTimeFormat("ru-RU", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Europe/Moscow"
  }).format(new Date(lead.createdAt));

  const text = [
    "🚗 Новая заявка с сайта ЛБ Моторс",
    "",
    `👤 Имя: ${lead.name}`,
    `📞 Телефон: ${formatPhone(lead.phone)}`,
    `🔧 Услуга: ${lead.service || "Не указана"}`,
    `💬 Комментарий: ${lead.comment || "Не указан"}`,
    `📍 Источник: ${lead.source}`,
    `🕐 ${createdAt}`
  ].join("\n");

  const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text,
      disable_web_page_preview: true
    })
  });

  if (!response.ok) {
    const details = await response.text().catch(() => "");
    throw new Error(`Telegram notification failed: ${response.status} ${details}`);
  }
}

app.get("/api/health", (req, res) => {
  res.json({ ok: true });
});

app.post("/api/lead", leadLimiter, async (req, res) => {
  const validation = validateLead(req.body || {});

  if (validation.honeypot) {
    res.json({ ok: true });
    return;
  }

  if (!validation.ok) {
    res.status(400).json({ ok: false, error: validation.error });
    return;
  }

  const lead = {
    ...validation.lead,
    ip: getClientIp(req),
    userAgent: sanitizeText(req.get("user-agent"), 300)
  };

  try {
    await saveLead(lead);

    try {
      await sendTelegramNotification(lead);
    } catch (telegramError) {
      console.error(telegramError.message);
    }

    res.json({ ok: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      ok: false,
      error: "Не удалось сохранить заявку. Позвоните нам напрямую."
    });
  }
});

app.get("*", (req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, "index.html"));
});

app.use((error, req, res, next) => {
  if (error.message === "CORS_ORIGIN_DENIED") {
    res.status(403).json({ ok: false, error: "Origin is not allowed." });
    return;
  }

  next(error);
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`LB Motors server is running on http://localhost:${PORT}`);
  });
}

module.exports = app;
