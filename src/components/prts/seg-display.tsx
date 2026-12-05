const segments = {
  a: "4,0 16,0 13,3 7,3",
  b: "17,1 17,17 14,14 14,4",
  c: "17,19 17,35 14,32 14,22",
  d: "4,36 7,33 13,33 16,36",
  e: "3,19 6,22 6,32 3,35",
  f: "3,1 6,4 6,14 3,17",
  g: "4,18 7,16.5 13,16.5 16,18 13,19.5 7,19.5",
};

const digits = ["abcdef", "bc", "abged", "abgcd", "fgbc", "afgcd", "afgedc", "abc", "abcdefg", "abcdfg"];

export function SegDisplay({ value, label }: { value: string; label?: string }) {
  return (
    <span role="img" aria-label={label ? `${label} ${value}` : value} className="prts-seg-display">
      {[...value].map((digit, index) => (
        <svg key={index} viewBox={digit === ":" ? "0 0 8 36" : "0 0 20 36"} aria-hidden>
          {digit === ":" ? <path d="M2 10h4v4H2zm0 12h4v4H2z" /> :
            Object.entries(segments).map(([key, points]) => <polygon key={key} points={points} opacity={(digit === "-" ? "g" : digits[Number(digit)])?.includes(key) ? 1 : .08} />)}
        </svg>
      ))}
    </span>
  );
}
