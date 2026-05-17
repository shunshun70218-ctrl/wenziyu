import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import QRCode from "https://esm.sh/qrcode@1.5.4";

const SUPABASE_URL = "https://ttupqgehhamfontewrfe.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_JyWvmNLe_3i41OAT9SRgUg_ZsTz2BJA";

const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

// ---------- 文字語 glyph generator ----------
// Each input character is converted to a small SVG composed of a base shape,
// 2–3 radiating strokes, and 0–3 peripheral dots. All parameters are derived
// deterministically from the character's Unicode codepoint, so the same input
// always renders the same glyph.

function hashChar(ch) {
  let code = ch.codePointAt(0);
  let h = code * 2654435761;
  h ^= h >>> 13;
  h = Math.imul(h, 2246822519);
  h ^= h >>> 15;
  return h >>> 0;
}

function glyphSVG(text, size = 60) {
  const chars = [...text.trim()];
  if (chars.length === 0) return "";
  const W = size;
  const H = size;
  const total = W * chars.length;
  let svg = `<svg viewBox="0 0 ${total} ${H}" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet" aria-hidden="true">`;
  chars.forEach((ch, i) => {
    const h = hashChar(ch);
    const xOff = i * W;
    const cx = xOff + W / 2;
    const cy = H / 2;

    // Base: circle or rounded rect
    if ((h & 1) === 0) {
      svg += `<circle cx="${cx}" cy="${cy}" r="${W * 0.36}" fill="none" stroke="currentColor" stroke-width="1.6"/>`;
    } else {
      const s = W * 0.72;
      svg += `<rect x="${cx - s / 2}" y="${cy - s / 2}" width="${s}" height="${s}" rx="${W * 0.08}" fill="none" stroke="currentColor" stroke-width="1.6"/>`;
    }

    // Inner strokes (2–4)
    const numStrokes = 2 + ((h >> 1) & 0x3);
    for (let s = 0; s < numStrokes; s++) {
      const angle = (((h >> (4 + s * 4)) & 0xF) / 16) * Math.PI * 2;
      const len = W * (0.18 + (((h >> (s * 3)) & 0x7) / 32));
      const ix = cx + Math.cos(angle) * (W * 0.06);
      const iy = cy + Math.sin(angle) * (W * 0.06);
      const ox = cx + Math.cos(angle) * (W * 0.06 + len);
      const oy = cy + Math.sin(angle) * (W * 0.06 + len);
      svg += `<line x1="${ix.toFixed(2)}" y1="${iy.toFixed(2)}" x2="${ox.toFixed(2)}" y2="${oy.toFixed(2)}" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`;
    }

    // Peripheral dots (0–3)
    const numDots = (h >> 12) & 0x3;
    for (let d = 0; d < numDots; d++) {
      const angle = (((h >> (14 + d * 3)) & 0x7) / 8) * Math.PI * 2;
      const r = W * 0.42;
      const dx = cx + Math.cos(angle) * r;
      const dy = cy + Math.sin(angle) * r;
      svg += `<circle cx="${dx.toFixed(2)}" cy="${dy.toFixed(2)}" r="${(W * 0.05).toFixed(2)}" fill="currentColor"/>`;
    }

    // Tiny center dot when codepoint bit set
    if ((h >> 20) & 1) {
      svg += `<circle cx="${cx}" cy="${cy}" r="${(W * 0.04).toFixed(2)}" fill="currentColor"/>`;
    }
  });
  svg += `</svg>`;
  return svg;
}

// ---------- DOM refs ----------
const $list = document.getElementById("list");
const $form = document.getElementById("addForm");
const $input = document.getElementById("wordInput");
const $btn = document.getElementById("addBtn");
const $toggle = document.getElementById("toggleBtn");
const $toggleLabel = $toggle.querySelector(".label");
const $status = document.getElementById("status");
const $count = document.getElementById("countLabel");
const $empty = document.getElementById("empty");
const $brandGlyph = document.getElementById("brandGlyph");
const $qr = document.getElementById("qr");
const $pageUrl = document.getElementById("pageUrl");
const $footerUrl = document.getElementById("footerUrl");

// Brand glyph: render 文字語 in the corner
$brandGlyph.innerHTML = glyphSVG("文字語");

// ---------- URL + QR Code ----------
const pageUrl = window.location.href.split("#")[0];
const displayUrl = pageUrl.replace(/^https?:\/\//, "");
$pageUrl.textContent = displayUrl;
$pageUrl.href = pageUrl;
$footerUrl.textContent = displayUrl;
$footerUrl.href = pageUrl;

QRCode.toCanvas(pageUrl, { margin: 1, width: 200, color: { dark: "#1f2024", light: "#ffffff" } }, (err, canvas) => {
  if (err) { console.error(err); return; }
  $qr.innerHTML = "";
  $qr.appendChild(canvas);
});

$qr.addEventListener("click", () => {
  const modal = document.createElement("div");
  modal.className = "qr-modal";
  const big = document.createElement("div");
  big.className = "big";
  const url = document.createElement("div");
  url.className = "modal-url";
  url.textContent = pageUrl;
  modal.appendChild(big);
  modal.appendChild(url);
  modal.addEventListener("click", () => modal.remove());
  document.body.appendChild(modal);
  QRCode.toCanvas(pageUrl, { margin: 1, width: 600, color: { dark: "#1f2024", light: "#ffffff" } }, (err, canvas) => {
    if (err) return;
    big.appendChild(canvas);
  });
});

// ---------- Rendering ----------
function renderEntry(row) {
  const li = document.createElement("li");
  li.className = "entry";
  li.dataset.id = row.id;
  const safeWord = row.word; // textContent sets text safely
  const original = document.createElement("div");
  original.className = "original";
  original.textContent = safeWord;
  const glyphRow = document.createElement("div");
  glyphRow.className = "glyph-row";
  glyphRow.innerHTML = glyphSVG(safeWord);
  const meta = document.createElement("div");
  meta.className = "meta";
  meta.textContent = formatTime(row.created_at);
  li.appendChild(original);
  li.appendChild(glyphRow);
  li.appendChild(meta);
  return li;
}

function formatTime(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function updateCount() {
  const n = $list.children.length;
  $count.textContent = `字典(${n} 筆)`;
  $empty.classList.toggle("hidden", n > 0);
}

function prepend(row) {
  if ($list.querySelector(`[data-id="${row.id}"]`)) return;
  const node = renderEntry(row);
  $list.prepend(node);
  updateCount();
}

// ---------- Initial load ----------
async function loadAll() {
  setStatus("讀取中…");
  const { data, error } = await supabase
    .from("vocabulary")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) {
    setStatus("讀取失敗:" + error.message, "err");
    return;
  }
  $list.innerHTML = "";
  data.forEach((row) => $list.appendChild(renderEntry(row)));
  updateCount();
  setStatus("已連線 · 即時同步開啟", "ok");
}

function setStatus(msg, kind = "") {
  $status.textContent = msg;
  $status.className = "status " + kind;
}

// ---------- Realtime ----------
function subscribe() {
  supabase
    .channel("vocab-changes")
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "vocabulary" },
      (payload) => prepend(payload.new)
    )
    .subscribe((status) => {
      if (status === "SUBSCRIBED") setStatus("已連線 · 即時同步開啟", "ok");
      else if (status === "CHANNEL_ERROR") setStatus("即時同步斷線", "err");
    });
}

// ---------- Submit ----------
$form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const word = $input.value.trim();
  if (!word) return;
  $btn.disabled = true;
  setStatus("送出中…");
  const { error } = await supabase.from("vocabulary").insert({ word });
  $btn.disabled = false;
  if (error) {
    setStatus("送出失敗:" + error.message, "err");
    return;
  }
  $input.value = "";
  $input.focus();
  setStatus("已新增 · 同步中", "ok");
});

// ---------- Toggle ----------
$toggle.addEventListener("click", () => {
  const showing = $toggle.getAttribute("aria-pressed") === "true";
  const next = !showing;
  $toggle.setAttribute("aria-pressed", String(next));
  document.body.classList.toggle("hide-runes", !next);
  $toggleLabel.textContent = next ? "顯示文字語" : "隱藏文字語";
});

// ---------- Boot ----------
loadAll().then(subscribe);
