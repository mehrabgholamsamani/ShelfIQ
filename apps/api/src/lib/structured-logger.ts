export interface StructuredLogger {
  info(event: string, data?: Record<string, unknown>): void;
  error(event: string, data?: Record<string, unknown>): void;
}
export const structuredLogger: StructuredLogger = {
  info: (event, data = {}) =>
    console.log(
      JSON.stringify({
        level: "info",
        event,
        ...data,
        timestamp: new Date().toISOString(),
      }),
    ),
  error: (event, data = {}) =>
    console.error(
      JSON.stringify({
        level: "error",
        event,
        ...data,
        timestamp: new Date().toISOString(),
      }),
    ),
};
