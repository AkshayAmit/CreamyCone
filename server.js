const fs = require("fs");
const path = require("path");
const cors = require("cors");
const dotenv = require("dotenv");
const express = require("express");
const helmet = require("helmet");
const { MongoClient } = require("mongodb");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");

dotenv.config();

function toPort(value, fallback) {
    const parsed = Number.parseInt(value, 10);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function toBool(value, fallback = false) {
    if (value === undefined || value === null || value === "") return fallback;
    return ["1", "true", "yes", "on"].includes(String(value).trim().toLowerCase());
}

const env = {
    nodeEnv: process.env.NODE_ENV || "development",
    port: toPort(process.env.PORT, 3000),
    host: process.env.HOST || "0.0.0.0",
    dbAdapter: process.env.DB_ADAPTER || "json",
    dataDir: path.resolve(process.cwd(), process.env.DATA_DIR || "data"),
    mongoDbName: process.env.MONGO_DB_NAME || "creamycone",
    mongoUri: process.env.MONGO_URI || "",
    adminPin: process.env.ADMIN_PIN || "1234",
    mockPayment: toBool(process.env.MOCK_PAYMENT, true)
};

env.clientUrl = process.env.CLIENT_URL || `http://localhost:${env.port}`;

const projectRoot = __dirname;
const dataFile = path.join(env.dataDir, "db.json");
let mongoClient = null;
let mongoDb = null;

const menu = [
    { id: "mango-tango", name: "Mango Tango", category: "fruit", price: 149 },
    { id: "belgian-brownie", name: "Belgian Brownie Sundae", category: "chocolate", price: 229 },
    { id: "strawberry-fields", name: "Strawberry Fields", category: "fruit", price: 139 },
    { id: "classic-waffle", name: "Classic Waffle Cone", category: "classic", price: 179 },
    { id: "cookie-cream", name: "Cookie Cream Shake", category: "classic", price: 189 },
    { id: "dark-choco", name: "Dark Chocolate Truffle", category: "chocolate", price: 169 },
    { id: "tender-coconut", name: "Tender Coconut Sorbet", category: "fruit", price: 129 },
    { id: "kulfi-falooda", name: "Kulfi Falooda Cup", category: "classic", price: 199 }
];

function splitOrigins(value) {
    return String(value || "")
        .split(",")
        .map(origin => origin.trim())
        .filter(Boolean);
}

function corsOptions() {
    const allowedOrigins = new Set([
        ...splitOrigins(env.clientUrl),
        `http://localhost:${env.port}`,
        `http://127.0.0.1:${env.port}`,
        "http://localhost:5500",
        "http://127.0.0.1:5500",
        "http://localhost:5501",
        "http://127.0.0.1:5501",
        "http://localhost:8080",
        "http://127.0.0.1:8080"
    ]);

    return {
        origin(origin, callback) {
            if (!origin || origin === "null" || allowedOrigins.has(origin)) {
                callback(null, true);
                return;
            }

            callback(new Error(`CORS blocked origin: ${origin}`));
        }
    };
}

function ensureStore() {
    fs.mkdirSync(env.dataDir, { recursive: true });

    if (!fs.existsSync(dataFile)) {
        writeJsonDb({ orders: [], inquiries: [] });
    }
}

function readJsonDb() {
    ensureStore();
    const data = JSON.parse(fs.readFileSync(dataFile, "utf8"));

    return {
        orders: Array.isArray(data.orders) ? data.orders : [],
        inquiries: Array.isArray(data.inquiries) ? data.inquiries : []
    };
}

function writeJsonDb(data) {
    fs.mkdirSync(env.dataDir, { recursive: true });
    const nextData = {
        orders: Array.isArray(data.orders) ? data.orders : [],
        inquiries: Array.isArray(data.inquiries) ? data.inquiries : []
    };
    const tempFile = `${dataFile}.tmp`;

    fs.writeFileSync(tempFile, `${JSON.stringify(nextData, null, 2)}\n`);
    fs.renameSync(tempFile, dataFile);
}

function createId(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function withoutMongoId(document) {
    if (!document) return null;
    const { _id, ...rest } = document;
    return rest;
}

function getCollection(name) {
    if (!mongoDb) {
        throw new Error("MongoDB is not connected.");
    }

    return mongoDb.collection(name);
}

async function connectStore() {
    if (env.dbAdapter === "json") {
        ensureStore();
        return;
    }

    if (env.dbAdapter !== "mongo") {
        throw new Error(`Unsupported DB_ADAPTER "${env.dbAdapter}". Use DB_ADAPTER=json or DB_ADAPTER=mongo.`);
    }

    if (!env.mongoUri) {
        throw new Error("MONGO_URI is required when DB_ADAPTER=mongo.");
    }

    mongoClient = new MongoClient(env.mongoUri, {
        serverSelectionTimeoutMS: 10000
    });
    await mongoClient.connect();
    mongoDb = mongoClient.db(env.mongoDbName);
    await Promise.all([
        getCollection("orders").createIndex({ id: 1 }, { unique: true }),
        getCollection("orders").createIndex({ createdAt: -1 }),
        getCollection("inquiries").createIndex({ id: 1 }, { unique: true }),
        getCollection("inquiries").createIndex({ createdAt: -1 })
    ]);
}

async function countOrders() {
    if (env.dbAdapter === "mongo") {
        return getCollection("orders").countDocuments();
    }

    return readJsonDb().orders.length;
}

async function listOrders() {
    if (env.dbAdapter === "mongo") {
        const orders = await getCollection("orders").find({}).sort({ createdAt: -1 }).toArray();
        return orders.map(withoutMongoId);
    }

    return readJsonDb().orders;
}

async function listInquiries() {
    if (env.dbAdapter === "mongo") {
        const inquiries = await getCollection("inquiries").find({}).sort({ createdAt: -1 }).toArray();
        return inquiries.map(withoutMongoId);
    }

    return readJsonDb().inquiries;
}

async function saveOrder(order) {
    if (env.dbAdapter === "mongo") {
        await getCollection("orders").insertOne(order);
        return order;
    }

    const db = readJsonDb();
    db.orders.unshift(order);
    writeJsonDb(db);
    return order;
}

async function saveInquiry(inquiry) {
    if (env.dbAdapter === "mongo") {
        await getCollection("inquiries").insertOne(inquiry);
        return inquiry;
    }

    const db = readJsonDb();
    db.inquiries.unshift(inquiry);
    writeJsonDb(db);
    return inquiry;
}

async function findOrderById(id) {
    if (env.dbAdapter === "mongo") {
        return withoutMongoId(await getCollection("orders").findOne({ id }));
    }

    return readJsonDb().orders.find(item => item.id === id) || null;
}

async function updateOrderById(id, updates) {
    const updatedAt = new Date().toISOString();
    const nextUpdates = { ...updates, updatedAt };

    if (env.dbAdapter === "mongo") {
        const result = await getCollection("orders").updateOne({ id }, { $set: nextUpdates });
        if (result.matchedCount === 0) return null;
        return withoutMongoId(await getCollection("orders").findOne({ id }));
    }

    const db = readJsonDb();
    const order = db.orders.find(item => item.id === id);
    if (!order) return null;
    Object.assign(order, nextUpdates);
    writeJsonDb(db);
    return order;
}

async function updateInquiryById(id, updates) {
    const updatedAt = new Date().toISOString();
    const nextUpdates = { ...updates, updatedAt };

    if (env.dbAdapter === "mongo") {
        const result = await getCollection("inquiries").updateOne({ id }, { $set: nextUpdates });
        if (result.matchedCount === 0) return null;
        return withoutMongoId(await getCollection("inquiries").findOne({ id }));
    }

    const db = readJsonDb();
    const inquiry = db.inquiries.find(item => item.id === id);
    if (!inquiry) return null;
    Object.assign(inquiry, nextUpdates);
    writeJsonDb(db);
    return inquiry;
}

function createReceipt(nextNumber) {
    const date = new Date();
    const datePart = [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0")
    ].join("");

    return `CC-${datePart}-${String(nextNumber).padStart(4, "0")}`;
}

function sanitizeText(value, maxLength = 500) {
    return String(value || "").trim().slice(0, maxLength);
}

function findMenuItem(id) {
    return menu.find(item => item.id === id);
}

function moneyNumber(value) {
    return Number(Number(value || 0).toFixed(2));
}

function httpError(status, message) {
    const error = new Error(message);
    error.status = status;
    return error;
}

function normalizeItems(items) {
    if (!Array.isArray(items) || items.length === 0) {
        throw httpError(400, "Please add at least one item before placing an order.");
    }

    return items.map(item => {
        const product = findMenuItem(item.id);
        const qty = Number.parseInt(item.qty, 10);

        if (!product || !Number.isInteger(qty) || qty <= 0) {
            throw httpError(400, "Your cart contains an invalid item. Please clear the cart and add items again.");
        }

        return {
            id: product.id,
            name: product.name,
            category: product.category,
            price: product.price,
            qty,
            lineTotal: moneyNumber(product.price * qty)
        };
    });
}

function calculateTotals(items, orderType) {
    const subtotal = items.reduce((sum, item) => sum + item.lineTotal, 0);
    const delivery = orderType === "Delivery" && subtotal > 0 && subtotal < 499 ? 40 : 0;
    const tax = Math.round(subtotal * 0.05);

    return {
        subtotal: moneyNumber(subtotal),
        delivery: moneyNumber(delivery),
        tax: moneyNumber(tax),
        total: moneyNumber(subtotal + delivery + tax)
    };
}

function requireAdmin(req, res, next) {
    if (req.get("X-Admin-Pin") !== env.adminPin) {
        res.status(401).json({ error: "Invalid admin PIN." });
        return;
    }

    next();
}

function sendPage(res, preferredFile) {
    const fallbackFile = preferredFile === "ice_cream.html" ? "ice cream.html" : preferredFile;
    const preferredPath = path.join(projectRoot, preferredFile);
    const fallbackPath = path.join(projectRoot, fallbackFile);
    const pagePath = fs.existsSync(preferredPath) ? preferredPath : fallbackPath;

    res.sendFile(pagePath);
}

const app = express();

app.disable("x-powered-by");
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors(corsOptions()));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan(env.nodeEnv === "production" ? "combined" : "dev"));

app.use("/api", rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: "draft-7",
    legacyHeaders: false
}));

app.get("/api/health", (req, res) => {
    res.json({
        ok: true,
        app: "CreamyCone",
        environment: env.nodeEnv,
        port: env.port,
        clientUrl: env.clientUrl,
        dbAdapter: env.dbAdapter
    });
});

app.get("/api/config", (req, res) => {
    res.json({
        appName: "CreamyCone",
        clientUrl: env.clientUrl,
        gatewayReady: false,
        paymentMode: env.mockPayment ? "mock" : "cash"
    });
});

app.get("/api/menu", (req, res) => {
    res.json({ products: menu });
});

app.post("/api/orders", async (req, res, next) => {
    try {
        const orderType = sanitizeText(req.body.orderType, 32) || "Pickup";
        const validOrderTypes = new Set(["Delivery", "Pickup", "Dine-in"]);

        if (!validOrderTypes.has(orderType)) {
            res.status(400).json({ error: "Please choose a valid order type." });
            return;
        }

        const customer = {
            name: sanitizeText(req.body.customer && req.body.customer.name, 120),
            phone: sanitizeText(req.body.customer && req.body.customer.phone, 40),
            email: sanitizeText(req.body.customer && req.body.customer.email, 160)
        };

        if (!customer.name || !customer.phone) {
            res.status(400).json({ error: "Name and phone are required." });
            return;
        }

        const delivery = {
            area: sanitizeText(req.body.delivery && req.body.delivery.area, 120),
            address: sanitizeText(req.body.delivery && req.body.delivery.address, 300),
            instructions: sanitizeText(req.body.delivery && req.body.delivery.instructions, 500)
        };

        if (orderType === "Delivery" && !delivery.address) {
            res.status(400).json({ error: "Delivery address is required." });
            return;
        }

        const items = normalizeItems(req.body.items);
        const totals = calculateTotals(items, orderType);
        const orderNumber = await countOrders() + 1;
        const now = new Date().toISOString();
        const order = {
            id: createId("ord"),
            receipt: createReceipt(orderNumber),
            createdAt: now,
            updatedAt: now,
            orderType,
            customer,
            delivery,
            items,
            totals,
            status: "received",
            fulfillmentStatus: "new",
            paymentMethod: env.mockPayment ? "mock" : "cash",
            paymentStatus: "verified",
            paymentId: `LOCAL-${Date.now()}`,
            gatewayOrderId: null
        };

        await saveOrder(order);

        res.status(201).json({ order, gatewayReady: false });
    } catch (error) {
        next(error);
    }
});

app.post("/api/payments/verify", async (req, res, next) => {
    try {
        const order = await findOrderById(sanitizeText(req.body.localOrderId, 120));

        if (!order) {
            res.status(404).json({ error: "Order not found." });
            return;
        }

        const updatedOrder = await updateOrderById(order.id, {
            paymentStatus: "verified",
            paymentId: sanitizeText(req.body.razorpay_payment_id, 120) || order.paymentId || `LOCAL-${Date.now()}`,
            gatewayOrderId: sanitizeText(req.body.razorpay_order_id, 120) || order.gatewayOrderId
        });

        res.json({ order: updatedOrder });
    } catch (error) {
        next(error);
    }
});

app.post("/api/inquiries", async (req, res, next) => {
    try {
    const name = sanitizeText(req.body.name, 120);
    const phone = sanitizeText(req.body.phone, 40);
    const message = sanitizeText(req.body.message, 800);

    if (!name || !phone || !message) {
        res.status(400).json({ error: "Name, phone, and message are required." });
        return;
    }

    const now = new Date().toISOString();
    const inquiry = {
        id: createId("inq"),
        createdAt: now,
        updatedAt: now,
        name,
        phone,
        email: sanitizeText(req.body.email, 160),
        eventType: sanitizeText(req.body.eventType, 80),
        preferredDate: sanitizeText(req.body.preferredDate, 40),
        address: sanitizeText(req.body.address, 300),
        message,
        status: "new"
    };

    await saveInquiry(inquiry);

    res.status(201).json({ inquiry });
    } catch (error) {
        next(error);
    }
});

app.get("/api/admin/orders", requireAdmin, async (req, res, next) => {
    try {
        res.json({ orders: await listOrders() });
    } catch (error) {
        next(error);
    }
});

app.get("/api/admin/inquiries", requireAdmin, async (req, res, next) => {
    try {
        res.json({ inquiries: await listInquiries() });
    } catch (error) {
        next(error);
    }
});

app.patch("/api/admin/orders/:id", requireAdmin, async (req, res, next) => {
    try {
    const allowed = new Set(["new", "preparing", "ready", "out_for_delivery", "completed", "cancelled"]);
    const nextStatus = sanitizeText(req.body.fulfillmentStatus, 40);

    if (!allowed.has(nextStatus)) {
        res.status(400).json({ error: "Invalid fulfillment status." });
        return;
    }

    const order = await updateOrderById(req.params.id, {
        fulfillmentStatus: nextStatus,
        status: nextStatus
    });

    if (!order) {
        res.status(404).json({ error: "Order not found." });
        return;
    }

    res.json({ order });
    } catch (error) {
        next(error);
    }
});

app.patch("/api/admin/inquiries/:id", requireAdmin, async (req, res, next) => {
    try {
    const allowed = new Set(["new", "contacted", "quoted", "closed"]);
    const nextStatus = sanitizeText(req.body.status, 40);

    if (!allowed.has(nextStatus)) {
        res.status(400).json({ error: "Invalid inquiry status." });
        return;
    }

    const inquiry = await updateInquiryById(req.params.id, {
        status: nextStatus
    });

    if (!inquiry) {
        res.status(404).json({ error: "Inquiry not found." });
        return;
    }

    res.json({ inquiry });
    } catch (error) {
        next(error);
    }
});

app.get("/", (req, res) => sendPage(res, "ice_cream.html"));
app.get("/index.html", (req, res) => sendPage(res, "index.html"));
app.get("/ice_cream.html", (req, res) => sendPage(res, "ice_cream.html"));
app.get("/ice%20cream.html", (req, res) => res.redirect(301, "/ice_cream.html"));
app.get("/admin", (req, res) => sendPage(res, "admin.html"));
app.get("/admin.html", (req, res) => sendPage(res, "admin.html"));
app.get("/dashboard", (req, res) => sendPage(res, "admin.html"));

app.use("/api", (req, res) => {
    res.status(404).json({ error: "API route not found." });
});

app.use((req, res) => {
    res.status(404).json({ error: "Page not found." });
});

app.use((error, req, res, next) => {
    if (res.headersSent) {
        next(error);
        return;
    }

    console.error(error);
    const isMongoError = error.name && String(error.name).toLowerCase().includes("mongo");
    const isDatabaseError = isMongoError || String(error.message || "").toLowerCase().includes("mongodb");

    if (isDatabaseError) {
        res.status(503).json({
            error: "Database save failed. Check MongoDB Atlas MONGO_URI, database user password, and Network Access IP settings."
        });
        return;
    }

    res.status(error.status || error.statusCode || 500).json({
        error: error.status || error.statusCode ? error.message : "Internal server error."
    });
});

let server = null;

connectStore()
    .then(() => {
        server = app.listen(env.port, env.host, () => {
            console.log(`CreamyCone server running on port ${env.port} using ${env.dbAdapter} storage`);
        });
    })
    .catch(error => {
        console.error("Failed to start CreamyCone server:", error);
        process.exit(1);
    });

function shutdown(signal) {
    console.log(`${signal} received. Closing HTTP server...`);
    const exit = async () => {
        if (mongoClient) {
            await mongoClient.close();
        }
        process.exit(0);
    };

    if (!server) {
        exit();
        return;
    }

    server.close(() => {
        exit();
    });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

module.exports = server;
