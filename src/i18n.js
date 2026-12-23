import { createI18n } from "vue-i18n";

import en from "./locales/en.json";
import ms from "./locales/ms.json";
import zh from "./locales/zh.json";

const messages = {
  en,
  ms,
  zh,
};
const i18n = createI18n({
  legacy: false,
  locale: "ms", // temporary, will override from store
  fallbackLocale: "en",
  messages,
});

export default i18n;
