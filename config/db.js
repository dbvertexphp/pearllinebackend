import mysql from "mysql2/promise";
import dotenv from "dotenv";

dotenv.config();

let pool = null;

export function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      host: process.env.DB_HOST || "127.0.0.1",
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER || "root",
      password: process.env.DB_PASSWORD ?? "",
      database: process.env.DB_NAME || "pearlline_db",
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      charset: "utf8mb4",
    });
  }
  return pool;
}

export const db = {
  query: (...args) => getPool().query(...args),
  execute: (...args) => getPool().execute(...args),
};

async function ensureSchemaEnhancements() {
  const p = getPool();
  // Ensure contactus supports full phone strings and subject without breaking existing rows
  try {
    const [cols] = await p.query("SHOW COLUMNS FROM contactus");
    const colMap = new Map(cols.map((c) => [c.Field, c.Type]));
    if (!colMap.has("subject")) {
      await p.query(
        "ALTER TABLE contactus ADD COLUMN subject VARCHAR(255) NOT NULL DEFAULT '' AFTER mobile",
      );
    }
    if (colMap.get("mobile") && !String(colMap.get("mobile")).toLowerCase().includes("varchar")) {
      await p.query("ALTER TABLE contactus MODIFY COLUMN mobile VARCHAR(30) NOT NULL DEFAULT ''");
    }
  } catch {
    // ignore if table permissions restrict ALTER
  }
}

const connectDB = async () => {
  const p = getPool();
  await p.query("SELECT 1");
  await ensureSchemaEnhancements();
  console.log(
    `MySQL Connected: ${process.env.DB_HOST || "127.0.0.1"}/${process.env.DB_NAME || "pearlline_db"}`,
  );
  return p;
};

export async function checkDbHealth() {
  try {
    await getPool().query("SELECT 1");
    return true;
  } catch {
    return false;
  }
}

export default connectDB;
