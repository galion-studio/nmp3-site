import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ViewSwitch } from "@/components/ViewSwitch";
import { prismProof, prismVertices } from "@/lib/hex3";

export const Route = createFileRoute("/solid")({ component: SolidPage });

function token(name: string, fallback: string): string {
  if (typeof document === "undefined") return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
}

function SolidPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [radius, setRadius] = useState(1);
  const [height, setHeight] = useState(1.2);
  const proof = prismProof(radius, height);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let stop = false;
    let cleanup = () => {};

    void import("three").then((THREE) => {
      if (stop) return;
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(token("--color-surface", "#1c1a16"));
      const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 50);
      scene.add(new THREE.AmbientLight(0xffffff, 0.55));
      const key = new THREE.DirectionalLight(0xffffff, 1.3);
      key.position.set(3, 4, 5);
      scene.add(key);

      const vertices = prismVertices(radius, height);
      const positions = new Float32Array(vertices.length * 3);
      vertices.forEach((vertex, index) => {
        positions[index * 3] = vertex.x;
        positions[index * 3 + 1] = vertex.y;
        positions[index * 3 + 2] = vertex.z;
      });
      const indices: number[] = [];
      const fan = (face: number[], flip: boolean) => {
        const order = flip ? [...face].reverse() : face;
        for (let i = 1; i < order.length - 1; i += 1) indices.push(order[0]!, order[i]!, order[i + 1]!);
      };
      fan([0, 1, 2, 3, 4, 5], true);
      fan([6, 7, 8, 9, 10, 11], false);
      for (let i = 0; i < 6; i += 1) {
        const next = (i + 1) % 6;
        indices.push(i, next, next + 6, i, next + 6, i + 6);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      const brass = new THREE.Color(token("--color-brass", "#d4a054"));
      const ink = new THREE.Color(token("--color-fg", "#f3eadc"));
      const mesh = new THREE.Mesh(
        geometry,
        new THREE.MeshStandardMaterial({ color: brass, roughness: 0.62, metalness: 0.04 }),
      );
      const edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(geometry),
        new THREE.LineBasicMaterial({ color: ink }),
      );
      scene.add(mesh, edges);
      const dot = new THREE.SphereGeometry(Math.max(0.035, radius * 0.055), 12, 8);
      const dots = vertices.map((vertex) => {
        const mark = new THREE.Mesh(dot, new THREE.MeshBasicMaterial({ color: ink }));
        mark.position.set(vertex.x, vertex.y, vertex.z);
        scene.add(mark);
        return mark;
      });

      let yaw = 0.7;
      let pitch = 0.45;
      let dragging = false;
      let lastX = 0;
      let lastY = 0;
      const down = (event: PointerEvent) => {
        dragging = true;
        lastX = event.clientX;
        lastY = event.clientY;
        canvas.setPointerCapture(event.pointerId);
      };
      const move = (event: PointerEvent) => {
        if (!dragging) return;
        yaw += (event.clientX - lastX) * 0.008;
        pitch = Math.max(-1.1, Math.min(1.1, pitch + (event.clientY - lastY) * 0.008));
        lastX = event.clientX;
        lastY = event.clientY;
      };
      const up = () => {
        dragging = false;
      };
      canvas.addEventListener("pointerdown", down);
      canvas.addEventListener("pointermove", move);
      canvas.addEventListener("pointerup", up);
      canvas.addEventListener("pointercancel", up);

      let raf = 0;
      const frame = () => {
        if (!dragging) yaw += 0.004;
        const width = canvas.clientWidth;
        const heightPx = canvas.clientHeight;
        if (width > 1 && heightPx > 1) {
          renderer.setSize(width, heightPx, false);
          camera.aspect = width / heightPx;
          camera.updateProjectionMatrix();
        }
        const dist = 2.6 * Math.hypot(radius, height / 2) + 1.4;
        camera.position.set(
          Math.cos(pitch) * Math.sin(yaw) * dist,
          Math.sin(pitch) * dist,
          Math.cos(pitch) * Math.cos(yaw) * dist,
        );
        camera.lookAt(0, 0, 0);
        renderer.render(scene, camera);
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
      cleanup = () => {
        cancelAnimationFrame(raf);
        canvas.removeEventListener("pointerdown", down);
        canvas.removeEventListener("pointermove", move);
        canvas.removeEventListener("pointerup", up);
        canvas.removeEventListener("pointercancel", up);
        geometry.dispose();
        mesh.material.dispose();
        edges.geometry.dispose();
        (edges.material as { dispose: () => void }).dispose();
        dot.dispose();
        for (const mark of dots) (mark.material as { dispose: () => void }).dispose();
        renderer.dispose();
      };
    });

    return () => {
      stop = true;
      cleanup();
    };
  }, [radius, height]);

  return (
    <main className="mx-auto min-h-screen max-w-5xl px-4 py-8 sm:px-6 sm:py-12">
      <header className="border-b border-line pb-6">
        <ViewSwitch />
        <p className="mt-5 font-mono text-xs tracking-widest text-brass">HEXAGONAL PRISM</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">3D hexagon</h1>
        <p className="mt-3 max-w-2xl text-sm text-muted">
          A right prism. Two hexagon caps and six rectangular walls. Euler count {proof.euler} is vertices {proof.vertices}{" "}
          minus edges {proof.edges} plus faces {proof.faces}. The hexagon side equals the radius. When the side equals the radius, the hexagonal cap has area 3√3/2. Drag to turn it. A
          hexagonal prism has 8 vertices, 12 edges, and 8 faces, and Euler's formula gives 8 - 12 + 8 = 2.
        </p>
      </header>

      <section className="mt-6 grid gap-4 sm:grid-cols-2">
        <Slider label="Radius" value={radius} min={0.6} max={1.8} onChange={setRadius} />
        <Slider label="Height" value={height} min={0.4} max={2.4} onChange={setHeight} />
      </section>

      <canvas
        ref={canvasRef}
        className="mt-4 aspect-square w-full touch-none rounded-card border border-line bg-surface sm:aspect-video"
        aria-label="Rotating hexagonal prism"
      />

      <section className="mt-6 overflow-hidden rounded-card border border-line bg-surface">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">Hexagonal prism</caption>
          <tbody>
            {(
              [
                ["Vertices", String(proof.vertices)],
                ["Edges", String(proof.edges)],
                ["Faces", `${proof.faces} (${proof.hexagons} hexagons, ${proof.rectangles} rectangles)`],
                ["Euler, vertices − edges + faces", String(proof.euler)],
                ["Hexagon side", `${proof.sideMin.toFixed(4)} … ${proof.sideMax.toFixed(4)}`],
                ["Vertical edge", proof.vertical.toFixed(4)],
                ["Apothem", proof.apothem.toFixed(4)],
              ] as const
            ).map(([label, value]) => (
              <tr key={label} className="border-b border-line last:border-b-0">
                <th scope="row" className="px-4 py-3 text-left font-normal text-muted sm:w-2/5">
                  {label}
                </th>
                <td className="px-4 py-3 font-mono">{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="flex min-h-11 flex-col gap-2 text-sm">
      <span className="flex items-baseline justify-between">
        {label} <span className="font-mono text-brass">{value.toFixed(2)}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={0.01}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </label>
  );
}
