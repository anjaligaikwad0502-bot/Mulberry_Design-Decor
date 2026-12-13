// Normalises a phone number to E.164. 10-digit numbers are treated as Indian (+91).
export function normalizePhone(input) {
  let d = String(input || "").trim().replace(/[^\d+]/g, "");

  if (d.startsWith("+")) {
    d = "+" + d.slice(1).replace(/\D/g, "");
  } else {
    d = d.replace(/\D/g, "");
    if (d.length === 10) d = "+91" + d;
    else if (d.length === 11 && d.startsWith("0")) d = "+91" + d.slice(1);
    else d = "+" + d;
  }

  if (d.startsWith("+91")) return /^\+91[6-9]\d{9}$/.test(d) ? d : null;
  return /^\+[1-9]\d{9,14}$/.test(d) ? d : null;
}
