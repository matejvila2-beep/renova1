import Link from "next/link";

const tools = [
  ["fasada", "Fasada", "/vanjski-radovi"],
  ["krov", "Krov", "/vanjski-radovi/krov"],
  ["dvoriste", "Dvorište", "/vanjski-radovi/dvoriste"],
] as const;

export default function ExteriorWorkNav({ current }: { current: (typeof tools)[number][0] }) {
  return (
    <nav aria-label="Planeri vanjskih radova" style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
      {tools.map(([id, label, href]) => (
        <Link key={id} href={href} aria-current={id === current ? "page" : undefined}
          className={id === current ? "btn lime" : "btn light"}
          style={{ minHeight: 44, display: "inline-flex", alignItems: "center", boxSizing: "border-box" }}>
          {label}
        </Link>
      ))}
    </nav>
  );
}
