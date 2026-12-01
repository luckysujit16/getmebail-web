import StoreButtons from "./StoreButtons";

/** Call to action used wherever an account is needed: everything account-based lives in the mobile app. */
export default function AppCTA({
  title = "Continue in the GetMeBail app",
  text = "Requesting a lawyer, paying your case fee and tracking your case all happen in the GetMeBail app for Android and iPhone.",
}: {
  title?: string;
  text?: string;
}) {
  return (
    <div className="glass-strong relative overflow-hidden p-8 sm:p-12">
      <div className="pointer-events-none absolute -left-20 -top-20 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
      <div className="relative flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
        <div className="max-w-xl">
          <p className="eyebrow">Mobile app</p>
          <h2 className="mt-3 font-display text-3xl font-bold sm:text-4xl">{title}</h2>
          <p className="mt-3 text-white/60">{text}</p>
        </div>
        <StoreButtons />
      </div>
    </div>
  );
}
