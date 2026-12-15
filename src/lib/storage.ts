import "server-only";
import { del, get, put } from "@vercel/blob";
import { createReadStream } from "node:fs";
import { mkdir, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";

// Penyimpanan file bukti dukung. Vercel Blob (private) bila BLOB_READ_WRITE_TOKEN ada;
// tanpa token (development lokal) file ditulis ke folder .uploads yang tidak ikut git.
// Yang disimpan di DB adalah pathname, bukan URL publik: file hanya bisa dibuka lewat
// /api/evidence/[itemId] yang memeriksa hak akses dulu.

const LOCAL_DIR = path.join(process.cwd(), ".uploads");
const blobEnabled = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN);

export async function saveFile(pathname: string, file: File): Promise<string> {
  if (blobEnabled()) {
    const blob = await put(pathname, file, { access: "private", contentType: file.type, addRandomSuffix: true });
    return blob.pathname;
  }
  if (process.env.NODE_ENV === "production") throw new Error("BLOB_READ_WRITE_TOKEN belum diisi");
  const target = path.join(LOCAL_DIR, pathname);
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, Buffer.from(await file.arrayBuffer()));
  return pathname;
}

export async function readFile(pathname: string): Promise<{ body: ReadableStream<Uint8Array>; size: number } | null> {
  if (blobEnabled()) {
    const result = await get(pathname, { access: "private" });
    if (!result || result.statusCode !== 200) return null;
    return { body: result.stream, size: result.blob.size };
  }
  const target = path.join(LOCAL_DIR, pathname);
  // Cegah path traversal: pathname dibuat server, tapi tetap dipastikan berada di dalam folder.
  if (!target.startsWith(LOCAL_DIR + path.sep)) return null;
  const info = await stat(target).catch(() => null);
  if (!info?.isFile()) return null;
  return { body: Readable.toWeb(createReadStream(target)) as ReadableStream<Uint8Array>, size: info.size };
}

/** Hapus file; kegagalan diabaikan karena file yatim tidak memengaruhi data. */
export async function deleteFile(pathname: string) {
  try {
    if (blobEnabled()) await del(pathname);
    else await rm(path.join(LOCAL_DIR, pathname), { force: true });
  } catch (err) {
    console.error("deleteFile", err);
  }
}
