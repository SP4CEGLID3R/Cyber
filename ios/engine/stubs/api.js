// Zaślepka static/js/api.js: zapytania idą wprost do logiki aplikacji.
export const state = {};
export const link = { handle: null };
export const GET = (url) => link.handle('GET', url);
export const POST = (url, body) => link.handle('POST', url, body);
