// Mulberry décor package price list (from "Mulberry Decor Packages" PDF).
// Prices are in rupees, GST as applicable. Order: [Premium, Elite, Royal].
// The server calculates the price itself, so a client cannot change it from the browser.
export const TIERS = ["Premium", "Elite", "Royal"];

const INDIV = {
  hm: { label: "Haldi/Mehendi", price: [60000, 70000, 90000] },
  sangeet: { label: "Sangeet", price: [170000, 190000, 225000] },
  engagement: { label: "Engagement", price: [150000, 165000, 190000] },
  vidhi: { label: "Vidhi", price: [75000, 90000, 110000] },
  reception: { label: "Reception", price: [200000, 225000, 255000] },
  vcr: { label: "Vidhi cum Reception", price: [210000, 235000, 265000] },
};

// "se" = the client chooses Sangeet or Engagement
const COMBOS = {
  p1: { fns: ["hm", "se", "vcr"], price: [275000, 299000, 349000] },
  p2: { fns: ["hm", "se", "vidhi", "reception"], price: [315000, 359000, 419000] },
  p3: { fns: ["se", "vcr"], price: [249000, 279000, 325000] },
  p4: { fns: ["se", "vidhi", "reception"], price: [299000, 344000, 389000] },
};

// Returns the verified package details, or null if the selection is not valid.
export function buildPackage(sel) {
  if (!sel || typeof sel !== "object") return null;
  const t = TIERS.indexOf(sel.tier);
  if (t < 0) return null;

  let ids, price, mode, comboId = "", se = "";

  if (sel.mode === "package") {
    const c = COMBOS[sel.comboId];
    if (!c || !["sangeet", "engagement"].includes(sel.se)) return null;
    mode = "package";
    comboId = sel.comboId;
    se = sel.se;
    ids = c.fns.map((f) => (f === "se" ? se : f));
    price = c.price[t];
  } else if (sel.mode === "individual") {
    ids = [...new Set(Array.isArray(sel.indiv) ? sel.indiv : [])];
    if (!ids.length || ids.some((id) => !INDIV[id])) return null;
    if (ids.includes("vcr") && (ids.includes("vidhi") || ids.includes("reception"))) return null;
    mode = "individual";
    price = ids.reduce((s, id) => s + INDIV[id].price[t], 0);
  } else {
    return null;
  }

  const functions = ids.map((id) => INDIV[id].label);
  const individualTotal = ids.reduce((s, id) => s + INDIV[id].price[t], 0);

  return {
    tier: sel.tier,
    mode,
    comboId,
    se,
    ids,
    functions,
    label: mode === "package" ? `Package ${comboId.slice(1)}: ${functions.join(" + ")}` : functions.join(" + "),
    price,
    individualTotal,
  };
}
