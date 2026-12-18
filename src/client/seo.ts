const LOCALE_METADATA = {
  fr: {
    title: "Polytour - Jeu de plateau multijoueur en ligne",
    description:
      "Jouez à Polytour, un jeu de plateau immobilier pour 2 à 8 joueurs. Choisissez votre pays, achetez des villes, construisez et jouez entre amis ou contre des bots.",
    imageAlt: "Plateau de jeu Polytour 3D avec ses villes et ses pions",
    socialLocale: "fr_FR",
    alternateLocale: "en_GB",
  },
  en: {
    title: "Polytour - Online Multiplayer Board Game",
    description:
      "Play Polytour, a 3D Monopoly-style property board game for 2-8 players. Pick Vietnam, USA, Japan, Korea, China or World Tour and play with friends or bots.",
    imageAlt: "Polytour 3D board game with landmarks and player tokens",
    socialLocale: "en_GB",
    alternateLocale: "vi_VN",
  },
  vi: {
    title: "GoTour 3D - Cờ Tỷ Phú Đa Quốc Gia (2-8 Người Chơi)",
    description:
      "Chơi cờ tỷ phú 3D trực tuyến cho 2 đến 8 người chơi. Chọn bản đồ Việt Nam, Mỹ, Nhật Bản, Hàn Quốc, Trung Quốc hoặc Thế Giới, xây nhà, khách sạn và chinh phục địa ốc.",
    imageAlt: "Bàn cờ tỷ phú 3D GoTour với công trình và linh vật 3D",
    socialLocale: "vi_VN",
    alternateLocale: "en_GB",
  },
} as const;

function setMeta(attribute: "name" | "property", key: string, value: string) {
  document
    .querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`)
    ?.setAttribute("content", value);
}

/** Language is a display preference on the same canonical URL. */
export function applyLocaleMetadata(locale: keyof typeof LOCALE_METADATA) {
  if (typeof document === "undefined") return;
  const metadata = LOCALE_METADATA[locale];
  document.documentElement.lang = locale;
  document.title = metadata.title;
  setMeta("name", "description", metadata.description);
  setMeta("property", "og:title", metadata.title);
  setMeta("property", "og:description", metadata.description);
  setMeta("property", "og:image:alt", metadata.imageAlt);
  setMeta("property", "og:locale", metadata.socialLocale);
  setMeta("property", "og:locale:alternate", metadata.alternateLocale);
  setMeta("name", "twitter:title", metadata.title);
  setMeta("name", "twitter:description", metadata.description);
  setMeta("name", "twitter:image:alt", metadata.imageAlt);
}
