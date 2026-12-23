import fs from "node:fs";
import path from "node:path";
import pg from "pg";

const password = process.env.SUPABASE_DB_PASSWORD;
if (!password) {
  console.error("SUPABASE_DB_PASSWORD is required");
  process.exit(1);
}

const projectRef = "twkjrynhrslyrurievab";
const encoded = encodeURIComponent(password);
const candidates = [
  `postgresql://postgres.${projectRef}:${encoded}@aws-0-eu-west-1.pooler.supabase.com:5432/postgres`,
  `postgresql://postgres.${projectRef}:${encoded}@aws-0-eu-west-1.pooler.supabase.com:6543/postgres`,
  `postgresql://postgres:${encoded}@db.${projectRef}.supabase.co:5432/postgres`,
];

const sql = fs.readFileSync(
  path.join("supabase", "migrations", "20261223000000_init_affiliate_scheduler.sql"),
  "utf8",
);

async function tryConnect(connectionString) {
  const client = new pg.Client({
    connectionString,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 15000,
  });
  await client.connect();
  return client;
}

let client;
let lastError;
for (const connectionString of candidates) {
  try {
    client = await tryConnect(connectionString);
    console.log("Connected to database");
    break;
  } catch (error) {
    lastError = error;
    console.error("Connection attempt failed:", error instanceof Error ? error.message : error);
  }
}

if (!client) {
  console.error("Unable to connect:", lastError instanceof Error ? lastError.message : lastError);
  process.exit(1);
}

try {
  await client.query("begin");
  await client.query(sql);
  await client.query("commit");
  const tables = await client.query(`
    select table_name
    from information_schema.tables
    where table_schema = 'public'
    order by table_name
  `);
  console.log("Public tables:", tables.rows.map((row) => row.table_name).join(", "));
} catch (error) {
  await client.query("rollback").catch(() => undefined);
  console.error("Migration failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await client.end();
}
