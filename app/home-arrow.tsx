type Direction = "up-right" | "right" | "down";

const paths = {
  "up-right": "M4 16 16 4M5 4h11v11",
  right: "M2 10h16m-7-7 7 7-7 7",
  down: "M10 2v16m-7-7 7 7 7-7",
};

export default function HomeArrow({ direction = "up-right", size = 16 }: { direction?: Direction; size?: number }) {
  return (
    <svg aria-hidden="true" focusable="false" width={size} height={size} viewBox="0 0 20 20"
      fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"
      style={{ flexShrink: 0, verticalAlign: "-0.12em" }}>
      <path d={paths[direction]} />
    </svg>
  );
}
