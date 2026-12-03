// Sending the OTP by SMS. No SMS provider is connected yet: codes are printed in the server log,
// and in development the API also returns the code so the app can show it.
// To go live, connect a provider (for example MSG91 or Twilio) here and set SMS_PROVIDER in .env.

export function smsConfigured() {
  return Boolean(process.env.SMS_PROVIDER);
}

export async function sendOtpSms(phone: string, code: string) {
  if (!smsConfigured()) {
    console.log(`[GetMeBail OTP] ${phone}: ${code} (no SMS provider configured)`);
    return;
  }
  // TODO: call the SMS provider's API here.
  throw new Error(`SMS_PROVIDER "${process.env.SMS_PROVIDER}" is set but not implemented in lib/sms.ts`);
}
