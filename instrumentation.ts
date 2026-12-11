// Runs once when the Next.js server starts. Starts the case date reminders (lib/caseflow/reminders.ts).
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startReminderLoop } = await import("./lib/caseflow/reminders");
    startReminderLoop();
  }
}
