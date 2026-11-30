// Reads an uploaded file on this device: PDF → text lines, screenshot → OCR text, CSV → rows.
// PDF.js and Tesseract load from a CDN on first use only, so they don't weigh down the app.
import Papa from "papaparse";

const load = new Function("url", "return import(url)"); // bypasses the bundler for CDN modules
const PDFJS = "https://cdn.jsdelivr.net/npm/pdfjs-dist@6.5.438/build/";
const TESSERACT = "https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.esm.min.js";

async function pdfText(file) {
  const pdfjs = await load(PDFJS + "pdf.min.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = PDFJS + "pdf.worker.min.mjs";
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  const lines = [];
  for (let p = 1; p <= doc.numPages; p++) {
    // Rebuild printed lines: group text pieces by height on the page, then left to right.
    const rows = new Map();
    for (const it of (await (await doc.getPage(p)).getTextContent()).items) {
      if (!it.str?.trim()) continue;
      const y = Math.round(it.transform[5]);
      const key = [...rows.keys()].find((k) => Math.abs(k - y) <= 2) ?? y;
      rows.set(key, [...(rows.get(key) || []), it]);
    }
    for (const y of [...rows.keys()].sort((a, b) => b - a)) lines.push(rows.get(y).sort((a, b) => a.transform[4] - b.transform[4]).map((i) => i.str.trim()).join("  "));
  }
  return lines.join("\n");
}

let ocr; // one Tesseract worker for the whole upload
async function imageText(file, onProgress) {
  if (!ocr) { const m = await load(TESSERACT); const { createWorker } = m.default || m; ocr = createWorker("eng", 1, { logger: (m) => m.status === "recognizing text" && onProgress?.(m.progress) }); }
  const { data } = await (await ocr).recognize(file);
  return data.text;
}
export async function stopOcr() { if (ocr) { const w = ocr; ocr = null; await (await w).terminate(); } }

const csvRows = (file) => new Promise((resolve, reject) =>
  Papa.parse(file, { header: true, skipEmptyLines: true, complete: (r) => resolve({ data: r.data, fields: r.meta.fields || [] }), error: reject }));

export async function readFile(file, onProgress) {
  const name = file.name.toLowerCase();
  if (name.endsWith(".csv") || file.type === "text/csv") return { kind: "csv", ...(await csvRows(file)) };
  if (name.endsWith(".pdf") || file.type === "application/pdf") return { kind: "text", text: await pdfText(file) };
  if (file.type.startsWith("image/")) return { kind: "text", text: await imageText(file, onProgress) };
  throw new Error("Use a PDF, CSV or screenshot (PNG/JPG).");
}
