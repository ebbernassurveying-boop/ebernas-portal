// Address ng API project. Walang laman = same-origin (/api/...), para gumana pa rin
// ang local dev at ang lumang single-project na deploy.
export const API_BASE = (process.env.REACT_APP_API_URL || "").replace(/\/+$/, "");
