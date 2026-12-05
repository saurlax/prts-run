const relative = new Intl.RelativeTimeFormat("zh-CN", { numeric: "auto" });
const absolute = new Intl.DateTimeFormat("zh-CN", { dateStyle: "medium", timeStyle: "long", timeZone: "Asia/Shanghai" });

export function RelativeTime({ date, now }: { date: Date | string; now: number }) {
  const timestamp = new Date(date);
  const seconds = (timestamp.getTime() - now) / 1000;
  const amount = Math.abs(seconds);
  const [unit, divisor] = amount >= 86_400 ? ["day", 86_400] as const
    : amount >= 3600 ? ["hour", 3600] as const
      : amount >= 60 ? ["minute", 60] as const : ["second", 1] as const;
  return <time dateTime={timestamp.toISOString()} title={absolute.format(timestamp)}>{relative.format(Math.trunc(seconds / divisor), unit)}</time>;
}
