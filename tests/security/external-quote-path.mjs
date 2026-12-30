import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

// Only a fresh local in-memory PostgreSQL WASM database is used; no Supabase secrets or network.
const require = createRequire(import.meta.url);
const { PGlite } = require(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const db = new PGlite();
const client = "00000000-0000-0000-0000-000000000001";
const project = "00000000-0000-0000-0000-000000000002";
const other = "00000000-0000-0000-0000-000000000003";
try {
  await db.exec("CREATE TABLE public.external_quotes(client_id uuid NOT NULL, project_id uuid NOT NULL, file_path text NOT NULL);");
  const insert = file => db.query("INSERT INTO public.external_quotes VALUES ($1, $2, $3)", [client, project, file]);
  await insert(client+"/"+project+"/existing.pdf");
  await db.exec(await readFile("supabase/migrations/20261230025500_external_quote_path_ownership.sql","utf8"));
  await insert(client+"/"+project+"/valid-quote.pdf");
  for (const bad of [
    other+"/"+project+"/file.pdf",
    client+"/"+other+"/file.pdf",
    client+"/"+project+"/",
    client+"/"+project+"/.",
    client+"/"+project+"/..",
    client+"/"+project+"/../file.pdf",
    client+"/"+project+"/%2e%2e",
    client+"/"+project+"/a\\b.pdf",
    client+"/"+project+"/nested/a.pdf",
  ]) {
    await assert.rejects(() => insert(bad), err => err.code === "23514", "Wrong owner, project or path shape must fail the database check");
  }
  assert.equal((await db.query("SELECT count(*)::int AS count FROM public.external_quotes")).rows[0].count, 2);
  assert.equal((await db.query("SELECT convalidated FROM pg_constraint WHERE conname='external_quotes_owner_project_file_path'")).rows[0].convalidated,true);
  // Inconsistent pre-migration row must abort validation without deleting,
  // rewriting, or silently laundering data. Exercise a separate fresh schema.
  const second = new PGlite();
  try {
    await second.exec("CREATE TABLE public.external_quotes(client_id uuid NOT NULL, project_id uuid NOT NULL, file_path text NOT NULL);");
    await second.query("INSERT INTO public.external_quotes VALUES ($1,$2,$3)", [client,project,other+"/"+project+"/old.pdf"]);
    await assert.rejects(second.exec(await readFile("supabase/migrations/20261230025500_external_quote_path_ownership.sql","utf8")), e=>e.code==="23514");
    await second.exec("ROLLBACK");
    const untouched=(await second.query("SELECT file_path FROM public.external_quotes")).rows;
    assert.deepEqual(untouched,[{file_path:other+"/"+project+"/old.pdf"}]);
    assert.equal((await second.query("SELECT count(*)::int AS n FROM pg_constraint WHERE conname='external_quotes_owner_project_file_path'")).rows[0].n,0);
  } finally {await second.close();}
  console.log("Passed local PostgreSQL: migration validates existing owned files, permits correct path and rejects 9 wrong owner/project/path cases.");
} finally {
  await db.close();
}
