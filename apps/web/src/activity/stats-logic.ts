export const monthLabel = (month: string) =>
  new Intl.DateTimeFormat("en", {
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${month}-01T00:00:00Z`));

export const monthLong = (month: string) =>
  new Intl.DateTimeFormat("en", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${month}-01T00:00:00Z`));

export const percent = (value: number, max: number) =>
  max <= 0 ? 0 : Math.round((value / max) * 100);

export const total = (counts: readonly { count: number }[]) =>
  counts.reduce((sum, c) => sum + c.count, 0);

export const starsLabel = (rating: number) =>
  `${rating} ${rating === 1 ? "star" : "stars"}`;

export const booksSummary = (count: number) =>
  `${count} ${count === 1 ? "book" : "books"} finished in the last 12 months.`;

export const shortDate = (date: string) =>
  new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));

export const pagesSummary = (sessions: readonly { pages: number }[]) => {
  if (sessions.length === 0) {
    return "No sessions with page numbers yet.";
  }
  const pages = sessions.reduce((sum, s) => sum + s.pages, 0);
  const average = Math.round(pages / sessions.length);
  return `${sessions.length} ${sessions.length === 1 ? "session" : "sessions"}, ${pages} ${pages === 1 ? "page" : "pages"} in total, ${average} per session on average.`;
};
