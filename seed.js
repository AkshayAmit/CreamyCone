const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");
const { MongoClient } = require("mongodb");

dotenv.config();

const dbAdapter = String(process.env.DB_ADAPTER || (process.env.MONGO_URI ? "mongo" : "json"))
    .trim()
    .toLowerCase();

async function resetMongo() {
    if (!process.env.MONGO_URI) {
        throw new Error("MONGO_URI is required when DB_ADAPTER=mongo.");
    }

    const client = new MongoClient(process.env.MONGO_URI);
    await client.connect();
    const db = client.db(process.env.MONGO_DB_NAME || "creamycone");
    await Promise.all([
        db.collection("orders").deleteMany({}),
        db.collection("inquiries").deleteMany({})
    ]);
    await client.close();
    console.log("MongoDB orders and inquiries reset.");
}

function resetJson() {
    const dataDir = path.resolve(process.cwd(), process.env.DATA_DIR || "data");
    const dataFile = path.join(dataDir, "db.json");

    fs.mkdirSync(dataDir, { recursive: true });
    fs.writeFileSync(dataFile, `${JSON.stringify({ orders: [], inquiries: [] }, null, 2)}\n`);
    console.log(`JSON data store reset at ${dataFile}`);
}

if (dbAdapter === "mongo" || dbAdapter === "mongodb") {
    resetMongo().catch(error => {
        console.error(error);
        process.exit(1);
    });
} else if (dbAdapter === "json") {
    resetJson();
} else {
    console.error(`Unsupported DB_ADAPTER "${dbAdapter}". Use DB_ADAPTER=mongo or DB_ADAPTER=json.`);
    process.exit(1);
}
