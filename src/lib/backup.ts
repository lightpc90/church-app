import "server-only";
import { Prisma } from "@prisma/client";
import prisma from "./prisma";

// Not backed up: a live access token doesn't belong in a downloaded file, and the log of backups isn't data.
const LEFT_OUT = new Set(["IntegrationToken", "BackupLog"]);
const BATCH = 1000;

/** Read from the schema, so a model added later is backed up without anyone remembering to list it. */
const collections = Prisma.dmmf.datamodel.models.filter((m) => !LEFT_OUT.has(m.name)).map((m) => m.dbName ?? m.name);

type RawDoc = { _id: Prisma.InputJsonValue };

/** Raw documents (MongoDB extended JSON), so ids and dates come back exactly as they were. */
async function* documents(collection: string) {
  let after: Prisma.InputJsonValue | undefined;
  while (true) {
    const res = (await prisma.$runCommandRaw({
      find: collection,
      filter: after === undefined ? {} : { _id: { $gt: after } },
      sort: { _id: 1 },
      limit: BATCH,
      batchSize: BATCH,
      singleBatch: true,
    })) as unknown as { cursor: { firstBatch: RawDoc[] } };
    const docs = res.cursor.firstBatch;
    // An empty page is the only sure end: a page of large records can hold fewer than BATCH.
    if (!docs.length) return;
    yield docs;
    after = docs[docs.length - 1]._id;
  }
}

/**
 * The backup as JSON text, in pieces, so its size isn't limited by memory or Vercel's 4.5 MB response cap.
 * `complete` comes last: a file without it was cut off, and both the dashboard and the restore script refuse it.
 */
export async function* backupChunks(by: string) {
  yield `{"app":"rccg-beautiful-gate","version":1,"createdAt":${JSON.stringify(new Date().toISOString())},"collections":{`;
  const counts: Record<string, number> = {};
  for (const [i, name] of collections.entries()) {
    counts[name] = 0;
    yield `${i ? "," : ""}\n${JSON.stringify(name)}:[`;
    for await (const docs of documents(name)) {
      yield (counts[name] ? ",\n" : "\n") + docs.map((d) => JSON.stringify(d)).join(",\n");
      counts[name] += docs.length;
    }
    yield "]";
  }
  yield `},\n"counts":${JSON.stringify(counts)},"complete":true}\n`;

  const records = Object.values(counts).reduce((a, b) => a + b, 0);
  await prisma.backupLog.create({ data: { by, records } }).catch((e) => console.error("[backup] couldn't log it:", e));
}

export type LastBackup = { by: string; records: number; createdAt: string } | null;

export async function lastBackup(): Promise<LastBackup> {
  const row = await prisma.backupLog.findFirst({ orderBy: { createdAt: "desc" } });
  return row && { by: row.by, records: row.records, createdAt: row.createdAt.toISOString() };
}
