export function LandingFacts({ held, total }: { held: number; total: number }) {
  const facts = [
    { value: `${held} of ${total}`, label: "checks" },
    { value: "+1", label: "chain step" },
    { value: "23", label: "drawing pitch" },
    { value: (37932).toLocaleString("en-US"), label: "ladder bytes" },
    { value: (397333).toLocaleString("en-US"), label: "witness bytes" },
    { value: (2097152).toLocaleString("en-US"), label: "package bytes" },
  ];

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {facts.map((fact) => (
        <div key={fact.label}>
          <p className="text-brass font-mono text-2xl">{fact.value}</p>
          <p className="text-sm text-muted">{fact.label}</p>
        </div>
      ))}
    </div>
  );
}
