const pct = (n) => `${Math.round(parseFloat(n) * 100)}%`;

export function plain(s) {
  if (!s) return s;
  return String(s)
    .replace(/^MOCK AI:\s*/, "")
    .replace(/^AI:\s*/, "")
    .replace(/^Seeded demo values:\s*/, "")
    .replace(/Full Agreement:\s*/g, "Text and photo agree: ")
    .replace(/TEXT_IMAGE_CATEGORY_CONFLICT:\s*/g, "Text and photo disagree: ")
    .replace(/REVIEW_REQUIRED:\s*/g, "Needs a second look: ")
    .replace(/text says drainage but detector found >=2 potholes at >=0\.85/, "text says drainage but the photo clearly shows 2 or more potholes")
    .replace(/router suggests (\w+) \(([\d.]+)\)/g, (_, c, n) => `the photo looks like ${c} (photo confidence ${pct(n)})`)
    .replace(/detector found (\d+) object\(s\)/g, (_, n) => `${n} problem ${n === "1" ? "spot" : "spots"} found in the photo`)
    .replace(/\(?\s*(?:router|detector) confidence ([\d.]+)\s*\)?/g, (_, n) => `(photo confidence ${pct(n)})`)
    .replace(/router says '(\w+)', confidence ([\d.]+)/g, (_, c, n) => `the photo looks like '${c}', confidence ${pct(n)}`)
    .replace(/,?\s*\(simplified demo geometry\)/g, "")
    .replace(/\s+\./g, ".")
    .replace(/\s{2,}/g, " ")
    .trim();
}
