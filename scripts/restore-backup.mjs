// Puts a backup from the dashboard's Backup tab back into the database in DATABASE_URL.
//   node scripts/restore-backup.mjs backup.json          shows what would be added
//   node scripts/restore-backup.mjs backup.json --yes    adds it
// Only adds records that are missing: never changes or deletes one that's already there.
import { readFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";

const args = process.argv.slice(2);
const write = args.includes("--yes");
const path = args.find((a) => !a.startsWith("--"));
const stop = (msg) => {
  console.error(msg);
  process.exit(1);
};
if (!path) stop("Usage: node scripts/restore-backup.mjs <backup.json> [--yes]");
if (!process.env.DATABASE_URL) stop("Set DATABASE_URL to the database to restore into.");

let backup;
try {
  backup = JSON.parse(readFileSync(path, "utf8"));
} catch (e) {
  stop(`Can't read ${path}: ${e.message}`);
}
if (backup.app !== "rccg-beautiful-gate" || backup.version !== 1) stop("This isn't a Beautiful Gate backup file.");
if (!backup.complete) stop("This backup is incomplete (the download was cut off). Use another one.");
for (const [name, docs] of Object.entries(backup.collections)) {
  if (docs.length !== backup.counts[name]) stop(`${name}: expected ${backup.counts[name]} records, found ${docs.length}. The file is damaged.`);
}

const BATCH = 500;
const prisma = new PrismaClient();
const target = new URL(process.env.DATABASE_URL);
console.log(`Backup from ${backup.createdAt}\nInto ${target.host}${target.pathname}\n`);

let failed = 0;
try {
  for (const [name, docs] of Object.entries(backup.collections)) {
    let added = 0;
    let present = 0;
    for (let i = 0; i < docs.length; i += BATCH) {
      const batch = docs.slice(i, i + BATCH);
      const found = await prisma.$runCommandRaw({
        find: name,
        filter: { _id: { $in: batch.map((d) => d._id) } },
        projection: { _id: 1 },
        batchSize: BATCH,
        singleBatch: true,
      });
      const have = new Set(found.cursor.firstBatch.map((d) => JSON.stringify(d._id)));
      const missing = batch.filter((d) => !have.has(JSON.stringify(d._id)));
      present += batch.length - missing.length;
      if (write && missing.length) {
        const res = await prisma.$runCommandRaw({ insert: name, documents: missing, ordered: false });
        added += res.n;
        for (const err of res.writeErrors ?? []) {
          failed++;
          console.error(`  ${name}: not added, ${err.errmsg}`);
        }
      } else added += missing.length;
    }
    if (docs.length) console.log(`${name}: ${added} ${write ? "added" : "to add"}, ${present} already there`);
  }
} finally {
  await prisma.$disconnect();
}
if (failed) stop(`\nFinished, but ${failed} records couldn't be added (see above).`);
console.log(write ? "\nRestore finished." : "\nNothing was changed. Run again with --yes to do it.");
