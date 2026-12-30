// Zaślepki modułów widoku (static/js/fx.js, modals.js, util.js): z logiki strony korzystamy, z jej ekranów nie.
export const errors = [];
export const toast = () => {};
export const toastError = (m) => { errors.push(String(m)); };
export const modal = () => () => {};
export const h = () => ({ click() {}, remove() {} });
