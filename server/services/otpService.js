// Sends the login OTP to the phone number the client typed in.
//
// Pick ONE provider with OTP_PROVIDER in server/.env, then fill in its keys.
// Keys live in .env only, never in code.
//
//   OTP_PROVIDER=msg91      India SMS (recommended for Indian numbers)
//     MSG91_AUTH_KEY=...
//     MSG91_TEMPLATE_ID=...      (your DLT-approved OTP template, using the ##OTP## variable)
//
//   OTP_PROVIDER=twilio     SMS worldwide
//     TWILIO_ACCOUNT_SID=...
//     TWILIO_AUTH_TOKEN=...
//     TWILIO_FROM=+1...          (or TWILIO_MESSAGING_SERVICE_SID=MG...)
//
//   OTP_PROVIDER=whatsapp   WhatsApp Business (Meta Cloud API), approved AUTHENTICATION template
//     WHATSAPP_TOKEN=...  WHATSAPP_PHONE_NUMBER_ID=...
//     WHATSAPP_TEMPLATE_OTP=...  (template name)   WHATSAPP_LANG=en
//
//   OTP_PROVIDER=console    testing only: prints the code in the terminal. Refused when
//                           NODE_ENV=production, so a live site can never run in demo mode.
//
// Also remove OTP_DEV_RETURN=true from .env, otherwise the code is shown in the browser.

const TIMEOUT = () => ({ signal: AbortSignal.timeout(12000) });

const digits = (phone) => String(phone).replace(/\D/g, ""); // "+919876543210" -> "919876543210"
const need = (...names) => {
  const missing = names.filter((n) => !process.env[n]);
  if (missing.length) throw new Error(`Missing in .env: ${missing.join(", ")}`);
};

async function viaMsg91(phone, code) {
  need("MSG91_AUTH_KEY", "MSG91_TEMPLATE_ID");
  const url = new URL("https://control.msg91.com/api/v5/otp");
  url.searchParams.set("template_id", process.env.MSG91_TEMPLATE_ID);
  url.searchParams.set("mobile", digits(phone));
  url.searchParams.set("authkey", process.env.MSG91_AUTH_KEY);
  url.searchParams.set("otp", code);
  url.searchParams.set("otp_expiry", "5");
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, ...TIMEOUT() });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || body.type === "error") throw new Error(`MSG91 rejected the request: ${body.message || res.status}`);
}

async function viaTwilio(phone, code) {
  need("TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN");
  if (!process.env.TWILIO_FROM && !process.env.TWILIO_MESSAGING_SERVICE_SID) {
    throw new Error("Missing in .env: TWILIO_FROM or TWILIO_MESSAGING_SERVICE_SID");
  }
  const form = new URLSearchParams({
    To: `+${digits(phone)}`,
    Body: `Your Mulberry Wedding Planning verification code is ${code}. It is valid for 5 minutes. Do not share it with anyone.`,
  });
  if (process.env.TWILIO_MESSAGING_SERVICE_SID) form.set("MessagingServiceSid", process.env.TWILIO_MESSAGING_SERVICE_SID);
  else form.set("From", process.env.TWILIO_FROM);
  const auth = Buffer.from(`${process.env.TWILIO_ACCOUNT_SID}:${process.env.TWILIO_AUTH_TOKEN}`).toString("base64");
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_ACCOUNT_SID}/Messages.json`, {
    method: "POST",
    headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: form,
    ...TIMEOUT(),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(`Twilio rejected the request: ${body.message || res.status}`);
  }
}

async function viaWhatsApp(phone, code) {
  need("WHATSAPP_TOKEN", "WHATSAPP_PHONE_NUMBER_ID", "WHATSAPP_TEMPLATE_OTP");
  const version = process.env.WHATSAPP_API_VERSION || "v20.0";
  const res = await fetch(`https://graph.facebook.com/${version}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: digits(phone),
      type: "template",
      template: {
        name: process.env.WHATSAPP_TEMPLATE_OTP,
        language: { code: process.env.WHATSAPP_LANG || "en" },
        // Meta "authentication" templates take the code in the body and in the copy-code button
        components: [
          { type: "body", parameters: [{ type: "text", text: code }] },
          { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: code }] },
        ],
      },
    }),
    ...TIMEOUT(),
  });
  if (!res.ok) throw new Error(`WhatsApp rejected the request: ${(await res.text()).slice(0, 200)}`);
}

export async function sendOtp(phone, code) {
  const provider = (process.env.OTP_PROVIDER || "console").toLowerCase();

  if (provider === "console") {
    if (process.env.NODE_ENV === "production") {
      throw new Error("OTP_PROVIDER=console is not allowed in production. Set msg91, twilio or whatsapp.");
    }
    console.log(`[OTP] ${phone} -> ${code}  (valid 5 minutes)`);
    return;
  }
  if (provider === "msg91") return viaMsg91(phone, code);
  if (provider === "twilio") return viaTwilio(phone, code);
  if (provider === "whatsapp") return viaWhatsApp(phone, code);

  throw new Error(`OTP provider "${provider}" is not configured`);
}
