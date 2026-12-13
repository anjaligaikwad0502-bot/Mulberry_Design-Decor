// Automatic WhatsApp message to the client after an enquiry.
//
// Needs the WhatsApp Business Platform (Meta Cloud API) and an APPROVED message template.
// Until it is configured, nothing is sent: the server just logs that it would have sent one,
// and Mulberry staff can still message the client from the dashboard with one click.
//
// .env settings (all required to switch it on):
//   WHATSAPP_PROVIDER=meta
//   WHATSAPP_TOKEN=...                 (permanent access token)
//   WHATSAPP_PHONE_NUMBER_ID=...       (from the Meta WhatsApp dashboard)
// Optional:
//   WHATSAPP_TEMPLATE_ENQUIRY=enquiry_thank_you   (approved template name)
//   WHATSAPP_LANG=en                              (template language code)
//   WHATSAPP_API_VERSION=v20.0
const isConfiguredValue = (value) => {
  const clean = String(value || "").trim();
  return Boolean(clean) && !/(?:paste[-_ ]|your[-_ ]|placeholder|<[^>]+>)/i.test(clean);
};

export function whatsappEnabled() {
  return (
    (process.env.WHATSAPP_PROVIDER || "off").toLowerCase() === "meta" &&
    isConfiguredValue(process.env.WHATSAPP_TOKEN) &&
    isConfiguredValue(process.env.WHATSAPP_PHONE_NUMBER_ID)
  );
}

const text = (v) => ({ type: "text", text: String(v ?? "").replace(/\s+/g, " ").trim().slice(0, 60) || "-" });

// Returns "sent", "failed" or "off". Template variables are filled in the order given.
async function sendTemplate(phone, templateName, params) {
  if (!whatsappEnabled()) {
    console.log(`[WhatsApp not connected] skipped template "${templateName}"`);
    return "off";
  }
  const recipient = String(phone || "").replace(/\D/g, "");
  if (!recipient) {
    console.error(`WhatsApp send failed: invalid recipient for template "${templateName}"`);
    return "failed";
  }

  const version = process.env.WHATSAPP_API_VERSION || "v20.0";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  let response;
  try {
    response = await fetch(
      `https://graph.facebook.com/${version}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: recipient,
          type: "template",
          template: {
            name: templateName,
            language: { code: process.env.WHATSAPP_LANG || "en" },
            components: [{ type: "body", parameters: params.map(text) }],
          },
        }),
        signal: controller.signal,
      }
    );
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    console.error("WhatsApp send failed:", response.status, (await response.text()).slice(0, 300));
    return "failed";
  }
  return "sent";
}

// Template 1 (default name enquiry_thank_you): {{1}} client name, {{2}} enquiry id
export const sendEnquiryThanks = ({ phone, name, enquiryId }) =>
  sendTemplate(phone, process.env.WHATSAPP_TEMPLATE_ENQUIRY || "enquiry_thank_you", [name, enquiryId]);

export const enquiryNotificationEnabled = () =>
  whatsappEnabled() && !!process.env.WHATSAPP_ENQUIRY_NOTIFY_PHONE;

export const sendEnquiryNotification = ({ name, phone, enquiryId, packageLabel, total }) => {
  const recipient = process.env.WHATSAPP_ENQUIRY_NOTIFY_PHONE;
  if (!enquiryNotificationEnabled()) {
    console.log(`[WhatsApp not connected] enquiry notification is not configured for ${enquiryId}`);
    return Promise.resolve("off");
  }
  return sendTemplate(
    recipient,
    process.env.WHATSAPP_TEMPLATE_ENQUIRY_NOTIFICATION || "the_decorwala",
    [enquiryId, name, phone, packageLabel, total]
  );
};

// Template 2 (default name booking_confirmed): {{1}} name, {{2}} date, {{3}} time, {{4}} how, {{5}} reference
export const sendBookingConfirmation = ({ phone, name, date, time, mode, ref }) =>
  sendTemplate(phone, process.env.WHATSAPP_TEMPLATE_BOOKING || "booking_confirmed", [name, date, time, mode, ref]);
