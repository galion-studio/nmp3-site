import { useEffect, useRef } from "react";
import { PACKAGE_BYTES } from "@/lib/catalog";
import { chainPlan, WITNESS_PAYLOAD } from "@/lib/noisemap";

const txs = Number(chainPlan(BigInt(PACKAGE_BYTES)).txs);

const BRASS = "#d4a054";
const PAD = 16;
const GAP = 6;
const FONT = 12;

function paint(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (width < 2 || height < 2) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, width, height);

  ctx.fillStyle = BRASS;
  ctx.font = `${FONT}px 'IBM Plex Mono', monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";

  const textY = height - PAD - FONT;
  const availW = width - PAD * 2;
  const availH = textY - GAP - PAD;

  if (txs > 0 && WITNESS_PAYLOAD > 0 && availW > 0 && availH > 0) {
    const size = Math.min((availW - GAP * (txs - 1)) / txs, availH);
    if (size > 0) {
      const rowW = txs * size + GAP * (txs - 1);
      const originX = PAD + (availW - rowW) / 2;
      const originY = PAD + Math.max(0, (availH - size) / 2);
      for (let index = 0; index < txs; index += 1) {
        ctx.fillRect(originX + index * (size + GAP), originY, size, size);
      }
    }
  }

  ctx.fillText(`${txs} txs`, width / 2, textY);
}

export function TxMark() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const draw = () => paint(canvas);
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  return <canvas ref={ref} className="block w-full" style={{ height: 180 }} />;
}
