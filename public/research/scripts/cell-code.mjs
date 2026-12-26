import { createServer } from "vite";

const QR = 2953;

function same(left, right) {
  if (left.length !== right.length) return false;
  for (let i = 0; i < left.length; i += 1) if (left[i] !== right[i]) return false;
  return true;
}

const server = await createServer({
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "error",
});

try {
  const { codeCells, radiusForBytes, readCellCode, sheetCells, writeCellCode, hexDisk } = await server.ssrLoadModule(
    "/src/lib/hex4.ts",
  );
  if (sheetCells(7) !== hexDisk(7).length) throw new Error("sheet formula is not the disk");
  if (codeCells(7) !== 507) throw new Error("radius 7 is not 507 cells");
  const radius = radiusForBytes(QR + 1);
  const cells = codeCells(radius);
  if (radius !== 18 || cells !== 3081) throw new Error(`QR radius is ${radius} cells ${cells}`);
  if (codeCells(17) >= QR + 1) throw new Error("radius 17 already passes a QR");
  const raw = new Uint8Array(QR + 1);
  for (let i = 0; i < raw.length; i += 1) raw[i] = i & 255;
  const file = writeCellCode(raw);
  const back = readCellCode(file);
  if (!same(raw, back)) throw new Error("read did not match");
  const twoMb = 2 * 1024 * 1024;
  const big = radiusForBytes(twoMb);
  console.log(
    JSON.stringify({
      drawn: codeCells(7),
      qr: QR,
      radius,
      cells,
      codeBytes: file.length,
      match: true,
      twoMbRadius: big,
      twoMbCells: codeCells(big),
    }),
  );
} finally {
  await server.close();
}
