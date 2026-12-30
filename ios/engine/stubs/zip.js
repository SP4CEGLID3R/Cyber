// Zaślepka web/zip.js: samo pakowanie i rozpakowanie ZIP robi Swift, tu przechodzi lista wpisów.
export const captured = { entries: null };
export async function makeZip(entries) { captured.entries = entries; return { size: 0 }; }
export const readZip = async (entries) => entries;
