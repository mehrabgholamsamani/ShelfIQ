export const percent = (value: number) => `${value.toFixed(1)}%`;
export const date = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat("en-FI", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }).format(new Date(value))
    : "No visits";
export const dateTime = (value: string) =>
  new Intl.DateTimeFormat("en-FI", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
