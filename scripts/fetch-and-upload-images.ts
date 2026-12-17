import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { createClient } from "@supabase/supabase-js";

const BUCKET_NAME = "product-images";
const LOCAL_IMAGES_DIR = path.join(process.cwd(), "scripts", "product-images");

const SUPPORTED_EXT_TO_MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
};

const WATERMARK_DOMAINS = [
  "shutterstock.com",
  "alamy.com",
  "istockphoto.com",
  "123rf.com",
  "dreamstime.com",
  "depositphotos.com",
  "vecteezy.com",
  "gettyimages.com",
  "stock.adobe.com",
  "freepik.com",
];

const PREFERRED_PHARMA_HOSTS = [
  "k24klik.com",
  "halodoc.com",
  "alodokter.com",
  "farmaku.com",
  "kalcare.com",
  "kimiafarma",
  "kalbe",
  "beurer",
  "onemed",
  "mundipharma",
  "combiphar",
  "sanbe",
  "tokopedia",
  "blibli",
  "cloudinary.com",
];

const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function loadEnvFile() {
  const envPath = path.join(process.cwd(), ".env");
  if (!fs.existsSync(envPath)) return;

  const content = fs.readFileSync(envPath, "utf-8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIdx = line.indexOf("=");
    if (eqIdx === -1) continue;

    const key = line.slice(0, eqIdx).trim();
    let value = line.slice(eqIdx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = value;
    }
  }
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeMatchToken(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function listLocalImageFiles(): Array<{
  filePath: string;
  stemNorm: string;
  ext: string;
  mime: string;
}> {
  if (!fs.existsSync(LOCAL_IMAGES_DIR)) return [];
  const entries = fs.readdirSync(LOCAL_IMAGES_DIR, { withFileTypes: true });
  const files: Array<{
    filePath: string;
    stemNorm: string;
    ext: string;
    mime: string;
  }> = [];

  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const ext = path.extname(entry.name).toLowerCase();
    const mime = SUPPORTED_EXT_TO_MIME[ext];
    if (!mime) continue;

    const fullPath = path.join(LOCAL_IMAGES_DIR, entry.name);
    const stat = fs.statSync(fullPath);
    if (stat.size <= 0) continue;

    const stem = path.basename(entry.name, path.extname(entry.name));
    files.push({
      filePath: fullPath,
      stemNorm: normalizeMatchToken(stem),
      ext,
      mime,
    });
  }

  return files;
}

function findLocalImageForProduct(
  product: { sku: string; name: string; brand: string },
  localFiles: ReturnType<typeof listLocalImageFiles>
): { filePath: string; ext: string; mime: string } | null {
  const skuNorm = normalizeMatchToken(product.sku);
  const nameNorm = normalizeMatchToken(product.name);
  const firstWordNorm = nameNorm.split(" ")[0] ?? "";
  const nameWords = new Set(nameNorm.split(" ").filter((w) => w.length >= 3));
  const brandWords = new Set(
    normalizeMatchToken(product.brand)
      .split(" ")
      .filter((w) => w.length >= 3)
  );

  // 1. Exact SKU match
  const bySku = localFiles.find((f) => f.stemNorm === skuNorm);
  if (bySku) return bySku;

  // 2. Exact full product name match
  const byFullName = localFiles.find((f) => f.stemNorm === nameNorm);
  if (byFullName) return byFullName;

  // 3. First word of product name match (e.g. Amlodipine.jpeg, OBH.jpeg, Termometer.jpeg)
  if (firstWordNorm) {
    const byFirstWord = localFiles.find((f) => f.stemNorm === firstWordNorm);
    if (byFirstWord) return byFirstWord;
  }

  // 4. Token match inside product name or brand
  const byWord = localFiles.find(
    (f) => nameWords.has(f.stemNorm) || brandWords.has(f.stemNorm)
  );
  if (byWord) return byWord;

  return null;
}

function detectImageTypeFromBuffer(
  buf: Buffer
): { ext: ".jpg" | ".png" | ".webp"; mime: string } | null {
  if (buf.length < 16) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: ".jpg", mime: "image/jpeg" };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47
  ) {
    return { ext: ".png", mime: "image/png" };
  }

  // WEBP: "RIFF" .... "WEBP"
  if (
    buf.subarray(0, 4).toString("ascii") === "RIFF" &&
    buf.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { ext: ".webp", mime: "image/webp" };
  }

  return null;
}

function cleanProductQueryName(name: string): string {
  return name.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim();
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function scoreCandidateUrl(url: string): number {
  const lower = url.toLowerCase();
  let score = 0;

  if (WATERMARK_DOMAINS.some((d) => lower.includes(d))) {
    return -1000;
  }
  if (PREFERRED_PHARMA_HOSTS.some((h) => lower.includes(h))) {
    score += 50;
  }
  if (/\.(jpg|jpeg|png|webp)(\?|$)/i.test(lower)) {
    score += 15;
  }
  if (lower.includes("white") || lower.includes("product") || lower.includes("kemasan")) {
    score += 10;
  }
  if (lower.startsWith("https://")) {
    score += 5;
  }
  return score;
}

async function searchBingImages(query: string): Promise<string[]> {
  const searchUrl =
    `https://www.bing.com/images/search?q=${encodeURIComponent(query)}` +
    `&qft=+filterui:imagesize-medium+filterui:photo-photo&form=IRFLTR`;

  const res = await fetch(searchUrl, {
    headers: {
      "User-Agent": BROWSER_UA,
      "Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7",
      Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    },
    signal: AbortSignal.timeout(12000),
  });

  if (!res.ok) return [];
  const html = await res.text();

  const urls: string[] = [];
  const mAttrRegex = /m="([^"]+)"/g;
  let match: RegExpExecArray | null;

  while ((match = mAttrRegex.exec(html)) !== null) {
    try {
      const decoded = decodeHtmlEntities(match[1]);
      if (!decoded.includes("murl")) continue;
      const parsed = JSON.parse(decoded) as { murl?: string };
      if (parsed.murl && parsed.murl.startsWith("http")) {
        urls.push(parsed.murl);
      }
    } catch {
      // Ignore malformed attribute JSON
    }
  }

  return urls;
}

async function searchDuckDuckGoImages(query: string): Promise<string[]> {
  const initRes = await fetch(
    `https://duckduckgo.com/?q=${encodeURIComponent(query)}&iax=images&ia=images`,
    {
      headers: {
        "User-Agent": BROWSER_UA,
        Accept: "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(10000),
    }
  );
  if (!initRes.ok) return [];
  const initHtml = await initRes.text();

  const vqdMatch =
    initHtml.match(/vqd=["']([^"']+)["']/) ??
    initHtml.match(/vqd=([0-9-]+)&/);
  if (!vqdMatch?.[1]) return [];

  const apiRes = await fetch(
    `https://duckduckgo.com/i.js?l=id-id&o=json&q=${encodeURIComponent(query)}&vqd=${encodeURIComponent(vqdMatch[1])}&f=,,,type:photo,,&p=1`,
    {
      headers: {
        "User-Agent": BROWSER_UA,
        Referer: "https://duckduckgo.com/",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(10000),
    }
  );
  if (!apiRes.ok) return [];

  const data = (await apiRes.json()) as {
    results?: Array<{ image?: string; width?: number; height?: number }>;
  };

  return (data.results ?? [])
    .filter((r) => (r.width ?? 0) >= 200 && (r.height ?? 0) >= 200)
    .map((r) => r.image)
    .filter((img): img is string => Boolean(img && img.startsWith("http")));
}

async function findAndDownloadProductImage(product: {
  sku: string;
  name: string;
  brand: string;
}): Promise<{ filePath: string; ext: string; mime: string } | null> {
  const cleanName = cleanProductQueryName(product.name);
  const queries = [
    `${cleanName} ${product.brand} kemasan`,
    `${cleanName} ${product.brand}`,
    `${cleanName} obat`,
  ];

  const collected = new Set<string>();

  for (const q of queries) {
    try {
      const bingUrls = await searchBingImages(q);
      for (const u of bingUrls) collected.add(u);
    } catch {
      // Fallback to next engine
    }

    if (collected.size < 5) {
      try {
        const ddgUrls = await searchDuckDuckGoImages(q);
        for (const u of ddgUrls) collected.add(u);
      } catch {
        // Ignore DDG search failure
      }
    }

    if (collected.size >= 10) break;
    await sleep(300);
  }

  const rankedUrls = Array.from(collected)
    .map((url) => ({ url, score: scoreCandidateUrl(url) }))
    .filter((item) => item.score >= 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 10)
    .map((item) => item.url);

  for (const candidateUrl of rankedUrls) {
    try {
      const res = await fetch(candidateUrl, {
        headers: {
          "User-Agent": BROWSER_UA,
          Accept: "image/avif,image/webp,image/png,image/jpeg,*/*;q=0.8",
        },
        signal: AbortSignal.timeout(12000),
      });

      if (!res.ok) continue;

      const contentType = (res.headers.get("content-type") ?? "").toLowerCase();
      if (contentType.includes("svg") || contentType.includes("html") || contentType.includes("text")) {
        continue;
      }

      const arrayBuf = await res.arrayBuffer();
      const buffer = Buffer.from(arrayBuf);

      // Ignore tiny icons/pixels and excessively huge files (> 8MB)
      if (buffer.byteLength < 4000 || buffer.byteLength > 8 * 1024 * 1024) {
        continue;
      }

      const detected = detectImageTypeFromBuffer(buffer);
      if (!detected) continue;

      const filePath = path.join(LOCAL_IMAGES_DIR, `${product.sku}${detected.ext}`);
      fs.writeFileSync(filePath, buffer);

      return {
        filePath,
        ext: detected.ext,
        mime: detected.mime,
      };
    } catch {
      // Try next candidate URL
    }
  }

  return null;
}

async function main() {
  loadEnvFile();

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib diisi di .env sebelum menjalankan script ini."
    );
  }

  fs.mkdirSync(LOCAL_IMAGES_DIR, { recursive: true });

  const prisma = new PrismaClient();
  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });

  const succeeded: Array<{
    sku: string;
    name: string;
    source: "LOCAL" | "DOWNLOADED";
    fileName: string;
    publicUrl: string;
  }> = [];

  const failed: Array<{
    sku: string;
    name: string;
    brand: string;
    reason: string;
  }> = [];

  try {
    // Ensure public Supabase bucket exists
    const { data: existingBucket, error: bucketError } = await supabase.storage.getBucket(
      BUCKET_NAME
    );

    if (bucketError || !existingBucket) {
      const { error: createError } = await supabase.storage.createBucket(BUCKET_NAME, {
        public: true,
        allowedMimeTypes: ["image/jpeg", "image/png", "image/webp", "image/svg+xml"],
      });
      if (createError && !createError.message.toLowerCase().includes("already exists")) {
        throw new Error(`Gagal membuat bucket "${BUCKET_NAME}": ${createError.message}`);
      }
      console.log(`[Storage] Bucket public "${BUCKET_NAME}" siap digunakan.`);
    }

    const products = await prisma.product.findMany({
      select: { id: true, sku: true, name: true, brand: true },
      orderBy: { sku: "asc" },
    });
    const localFiles = listLocalImageFiles();

    console.log(`\nMemproses ${products.length} produk (${localFiles.length} file lokal ditemukan)...\n`);

    for (const product of products) {
      let imageAsset = findLocalImageForProduct(product, localFiles);
      let source: "LOCAL" | "DOWNLOADED" = "LOCAL";

      if (imageAsset) {
        console.log(`[LOCAL]      ${product.sku} -> pakai file lokal ${path.basename(imageAsset.filePath)}`);
      } else {
        console.log(`[SEARCH]     ${product.sku} (${product.name} - ${product.brand})...`);
        imageAsset = await findAndDownloadProductImage(product);
        source = "DOWNLOADED";
        await sleep(400);
      }

      if (!imageAsset) {
        console.log(`[FAILED]     ${product.sku} -> tidak ditemukan gambar valid`);
        failed.push({
          sku: product.sku,
          name: product.name,
          brand: product.brand,
          reason: "Tidak ada kandidat gambar .jpg/.png/.webp valid yang berhasil diunduh",
        });
        continue;
      }

      const fileBuffer = fs.readFileSync(imageAsset.filePath);
      const bufferFormat = detectImageTypeFromBuffer(fileBuffer);
      const actualExt = bufferFormat?.ext ?? imageAsset.ext;
      const actualMime = bufferFormat?.mime ?? imageAsset.mime;
      const contentHash = crypto
        .createHash("sha256")
        .update(fileBuffer)
        .digest("hex")
        .slice(0, 8);
      const fileName = `${product.sku}-${contentHash}${actualExt}`;

      // Remove any older unhashed or stale-hash objects for this SKU in the bucket
      const { data: existingObjects } = await supabase.storage
        .from(BUCKET_NAME)
        .list("", { limit: 200, search: product.sku });
      const staleFiles = (existingObjects ?? [])
        .map((obj) => obj.name)
        .filter(
          (name) =>
            name !== fileName &&
            (name.startsWith(`${product.sku}.`) || name.startsWith(`${product.sku}-`))
        );
      if (staleFiles.length > 0) {
        await supabase.storage.from(BUCKET_NAME).remove(staleFiles);
      }

      const { error: uploadError } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(fileName, fileBuffer, {
          contentType: actualMime,
          cacheControl: "31536000",
          upsert: true,
        });

      if (uploadError) {
        console.log(`[UPLOAD ERR] ${product.sku} -> ${uploadError.message}`);
        failed.push({
          sku: product.sku,
          name: product.name,
          brand: product.brand,
          reason: `Gagal upload ke Supabase Storage: ${uploadError.message}`,
        });
        continue;
      }

      const { data: publicUrlData } = supabase.storage
        .from(BUCKET_NAME)
        .getPublicUrl(fileName);

      const publicUrl = publicUrlData.publicUrl;

      await prisma.product.update({
        where: { id: product.id },
        data: { imageUrl: publicUrl },
      });

      console.log(`[OK]         ${product.sku} (${source}) -> ${publicUrl}`);
      succeeded.push({
        sku: product.sku,
        name: product.name,
        source,
        fileName,
        publicUrl,
      });
    }

    console.log("\n============================================================");
    console.log("RINGKASAN FETCH & UPLOAD FOTO PRODUK HOPECARE APOTEK");
    console.log("============================================================");
    console.log(`Total Produk : ${products.length}`);
    console.log(`Berhasil     : ${succeeded.length}`);
    console.log(`Gagal        : ${failed.length}`);

    if (succeeded.length > 0) {
      console.log("\n--- DAFTAR SKU BERHASIL ---");
      for (const item of succeeded) {
        console.log(`  ✓ ${item.sku} [${item.source}] -> ${item.fileName}`);
      }
    }

    if (failed.length > 0) {
      console.log("\n--- DAFTAR SKU GAGAL (SILAKAN LENGKAPI MANUAL) ---");
      for (const item of failed) {
        console.log(`  ✗ ${item.sku} (${item.name} | ${item.brand}) -> ${item.reason}`);
      }
      console.log(
        `\nTip: Simpan foto produk secara manual ke folder:\n  ${LOCAL_IMAGES_DIR}\ndengan nama {NamaProduk}.jpg/.png/.webp atau {SKU}.jpg/.png/.webp lalu jalankan ulang script ini.`
      );
    }
    console.log("============================================================\n");
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Script gagal:", err);
  process.exit(1);
});
