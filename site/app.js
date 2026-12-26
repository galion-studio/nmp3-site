(() => {
  const SEAL_HEAD = 40;
  const GCM_TAG = 16;
  const MAP_BYTES = 20308;
  const PASSPHRASE = "galion-heart-open";
  const ITERATIONS = 1000;

  const $ = (id) => document.getElementById(id);

  function setText(id, value) {
    const el = $(id);
    if (el) el.textContent = value == null || value === "" ? "—" : String(value);
  }

  async function loadStatus() {
    try {
      const res = await fetch("./status.json", { cache: "no-store" });
      if (!res.ok) throw new Error("status " + res.status);
      const data = await res.json();
      setText("meta-status", data.status);
      setText("meta-commit", data.commit);
      setText("meta-updated", data.updated_at_utc);
      setText("meta-run", data.run_number);
      setText("meta-trigger", data.trigger);
      setText("meta-url", data.url);
    } catch (err) {
      setText("meta-status", "unavailable");
      setText("meta-commit", "unavailable");
      setText("meta-updated", "unavailable");
      setText("meta-run", "unavailable");
      setText("meta-trigger", "unavailable");
      setText("meta-url", "unavailable");
    }
  }

  function samplePayload() {
    // One ROOF-sized sample: 20,308 bytes. Deterministic, not the 31,457,280-byte repeated file.
    const bytes = new Uint8Array(MAP_BYTES);
    const label = new TextEncoder().encode("NMP3 ROOF sample ");
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = label[i % label.length] ^ (i & 0xff);
    }
    return bytes;
  }

  async function gzip(bytes) {
    const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  async function gunzip(bytes) {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  async function deriveKey(salt) {
    const base = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(PASSPHRASE),
      "PBKDF2",
      false,
      ["deriveKey"]
    );
    return crypto.subtle.deriveKey(
      { name: "PBKDF2", salt, iterations: ITERATIONS, hash: "SHA-256" },
      base,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"]
    );
  }

  function writeHead(rawLength, salt, iv) {
    const head = new Uint8Array(SEAL_HEAD);
    head.set(new TextEncoder().encode("SEAL"), 0);
    const view = new DataView(head.buffer);
    view.setUint32(4, 1, true);
    view.setUint32(8, rawLength, true);
    head.set(salt, 12);
    head.set(iv, 28);
    return head;
  }

  function readHead(sealed) {
    const magic = new TextDecoder().decode(sealed.subarray(0, 4));
    const view = new DataView(sealed.buffer, sealed.byteOffset, sealed.byteLength);
    return {
      magic,
      version: view.getUint32(4, true),
      rawLength: view.getUint32(8, true),
      salt: sealed.subarray(12, 28),
      iv: sealed.subarray(28, 40),
    };
  }

  function equalBytes(a, b) {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
    return diff === 0;
  }

  async function runSealCheck() {
    const button = $("seal-run");
    const state = $("seal-state");
    const results = $("seal-results");
    button.disabled = true;
    state.className = "state";
    state.textContent = "Sealing sample…";
    try {
      if (!window.CompressionStream || !window.DecompressionStream || !crypto.subtle) {
        throw new Error("This browser does not support CompressionStream or WebCrypto.");
      }
      const raw = samplePayload();
      const compressed = await gzip(raw);
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const key = await deriveKey(salt);
      const cipherWithTag = new Uint8Array(
        await crypto.subtle.encrypt({ name: "AES-GCM", iv, tagLength: 128 }, key, compressed)
      );
      const head = writeHead(raw.length, salt, iv);
      const sealed = new Uint8Array(head.length + cipherWithTag.length);
      sealed.set(head, 0);
      sealed.set(cipherWithTag, head.length);

      const parsed = readHead(sealed);
      if (parsed.magic !== "SEAL" || parsed.version !== 1) throw new Error("Seal header did not match.");
      if (sealed.length < SEAL_HEAD + GCM_TAG) throw new Error("Sealed output is shorter than head plus tag.");
      const body = sealed.subarray(SEAL_HEAD);
      const openedKey = await deriveKey(parsed.salt);
      const openedCompressed = new Uint8Array(
        await crypto.subtle.decrypt({ name: "AES-GCM", iv: parsed.iv, tagLength: 128 }, openedKey, body)
      );
      const opened = await gunzip(openedCompressed);
      const ok = parsed.rawLength === raw.length && equalBytes(opened, raw) && head.length === SEAL_HEAD;

      setText("out-head", SEAL_HEAD + " bytes");
      setText("out-tag", GCM_TAG + " bytes");
      setText("out-gz", compressed.length.toLocaleString("en-US") + " bytes");
      setText("out-total", sealed.length.toLocaleString("en-US") + " bytes");
      setText("out-raw", raw.length.toLocaleString("en-US") + " bytes");
      setText("out-rt", ok ? "verified" : "failed");
      results.hidden = false;
      state.className = ok ? "state ok" : "state bad";
      state.textContent = ok
        ? "Round-trip verified. Sealed total = SEAL_HEAD (40) + compressed size + GCM_TAG (16)."
        : "Round-trip failed.";
    } catch (err) {
      results.hidden = false;
      setText("out-rt", "failed");
      state.className = "state bad";
      state.textContent = err && err.message ? err.message : "Seal check failed.";
    } finally {
      button.disabled = false;
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    loadStatus();
    const button = $("seal-run");
    if (button) button.addEventListener("click", runSealCheck);
  });
})();
