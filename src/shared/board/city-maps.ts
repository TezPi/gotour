import type { CountryId } from "./types.js";

/**
 * The ten modelled cities. Names are listed in play order; `COUNTRY_MAPS`
 * turns each entry into a full map. Their models are built from the same
 * palettes in `tools/art/cities`.
 */
type Names = Readonly<Record<number, string>>;
type Text = { readonly vi: string; readonly en: string; readonly fr: string };
export type CityMapData = {
  readonly label: Text;
  readonly subtitle: Text;
  readonly landmarkTitle: Text;
  readonly lawnBase: string;
  readonly lawnStripe: string;
  readonly plazaFill: string;
  readonly plazaRing: string;
  readonly waterColor: string;
  readonly treePalette: readonly string[];
  readonly flowerPalette: readonly string[];
  readonly boardRimLight: string;
  readonly boardRimDark: string;
  readonly regionColors: Readonly<Record<CountryId, string>>;
  /** 24 cities and resorts, tile 1 to 31. */
  readonly lots: string;
  /** 15 more cities for the larger boards, in `ExtraCityKey` order. */
  readonly extras: string;
  /** Names that read differently in Vietnamese or French, by tile. */
  readonly vi?: Names;
  readonly fr?: Names;
};

export const CITY_MAP_IDS = [
  "th",
  "sg",
  "in",
  "au",
  "ae",
  "gr",
  "br",
  "no",
  "mx",
  "tr",
] as const;
export type CityMapId = (typeof CITY_MAP_IDS)[number];

export function isCityMapId(id: string): id is CityMapId {
  return (CITY_MAP_IDS as readonly string[]).includes(id);
}

export const CITY_MAP_DATA: Readonly<Record<CityMapId, CityMapData>> = {
  th: {
    label: { vi: "Thái Lan", en: "Thailand", fr: "Thaïlande" },
    subtitle: {
      vi: "Bangkok · Chiang Mai · Phuket · Ayutthaya",
      en: "Bangkok · Chiang Mai · Phuket · Ayutthaya",
      fr: "Bangkok · Chiang Mai · Phuket · Ayutthaya",
    },
    landmarkTitle: {
      vi: "Chùa Bình Minh & Vịnh Đá Vôi",
      en: "Wat Arun & Limestone Bay",
      fr: "Wat Arun et baie karstique",
    },
    lawnBase: "#6fb04a",
    lawnStripe: "#7fbf57",
    plazaFill: "#f7e3b5",
    plazaRing: "#d9a441",
    waterColor: "#35bdc4",
    treePalette: ["#4d9843", "#6ab04a", "#38824a"],
    flowerPalette: ["#e0589c", "#ffd166", "#fffaf0", "#b483e0"],
    boardRimLight: "#a5502f",
    boardRimDark: "#6b2b1b",
    regionColors: {
      A: "#4f8fd8",
      B: "#f08a3a",
      C: "#4fb36a",
      D: "#8a78c9",
      E: "#b3765a",
      F: "#e3b21f",
      G: "#2bb0a6",
      H: "#e0589c",
      I: "#dd5a4c",
      J: "#4aa6de",
      K: "#93b83b",
      L: "#5d63c4",
    },
    lots: "Nan|Lampang|Chiang Rai|Koh Chang|Lopburi|Sukhothai|Ayutthaya|Udon Thani|Khon Kaen|Korat|Hua Hin|Koh Samui|Kanchanaburi|Krabi|Phi Phi|Phuket|Rayong|Chonburi|Pattaya|Railay|Pai|Chiang Mai|Thonburi|Bangkok",
    extras:
      "Trang|Satun|Songkhla|Surin|Buriram|Ubon|Cha-am|Phang Nga|Loei|Nong Khai|Sakon Nakhon|Lamphun|Nonthaburi|Silom|Siam",
  },
  sg: {
    label: { vi: "Singapore", en: "Singapore", fr: "Singapour" },
    subtitle: {
      vi: "Marina Bay · Orchard · Sentosa · Bugis",
      en: "Marina Bay · Orchard · Sentosa · Bugis",
      fr: "Marina Bay · Orchard · Sentosa · Bugis",
    },
    landmarkTitle: {
      vi: "Vịnh Marina & Rừng Siêu Cây",
      en: "Marina Bay & Supertree Grove",
      fr: "Marina Bay et jardin des Supertrees",
    },
    lawnBase: "#5fb560",
    lawnStripe: "#6fc26e",
    plazaFill: "#f3ece4",
    plazaRing: "#d98f86",
    waterColor: "#3aa6d0",
    treePalette: ["#3f9152", "#5cab57", "#2f7a4d"],
    flowerPalette: ["#e0589c", "#ffffff", "#b06fd6", "#ffcf5c"],
    boardRimLight: "#c2453f",
    boardRimDark: "#7f2630",
    regionColors: {
      A: "#3f8fd0",
      B: "#f2913d",
      C: "#45ab74",
      D: "#8d83b8",
      E: "#b5806a",
      F: "#e8b730",
      G: "#27aeb4",
      H: "#e2609b",
      I: "#e05c55",
      J: "#55a8dd",
      K: "#8cba46",
      L: "#6a6fcb",
    },
    lots: "Woodlands|Yishun|Sembawang|Pulau Ubin|Jurong|Clementi|Holland|Bishan|Toa Payoh|Ang Mo Kio|Geylang|East Coast|Katong|Little India|Lazarus|Chinatown|Kampong Glam|Bugis|Clarke Quay|Sentosa|Tiong Bahru|Orchard|Raffles Place|Marina Bay",
    extras:
      "Punggol|Sengkang|Hougang|Tampines|Bedok|Pasir Ris|Kallang|Tanjong Pagar|Queenstown|Dover|Buona Vista|Dempsey|Novena|Newton|City Hall",
  },
  in: {
    label: { vi: "Ấn Độ", en: "India", fr: "Inde" },
    subtitle: {
      vi: "Mumbai · New Delhi · Agra · Jaipur",
      en: "Mumbai · New Delhi · Agra · Jaipur",
      fr: "Mumbai · New Delhi · Agra · Jaipur",
    },
    landmarkTitle: {
      vi: "Đền Taj Mahal & Bến Sông Hằng",
      en: "Taj Mahal & Ganges Ghats",
      fr: "Taj Mahal et ghats du Gange",
    },
    lawnBase: "#9dbb4f",
    lawnStripe: "#abc85e",
    plazaFill: "#f8dcc0",
    plazaRing: "#dd8a5a",
    waterColor: "#45b3ac",
    treePalette: ["#5f9a45", "#7fb04c", "#44803f"],
    flowerPalette: ["#ff9a2e", "#ffcf3f", "#e84f7f", "#fff3cf"],
    boardRimLight: "#c55f36",
    boardRimDark: "#7f3620",
    regionColors: {
      A: "#3c8fcf",
      B: "#f0822e",
      C: "#58a955",
      D: "#8f79bd",
      E: "#b06f52",
      F: "#e5b322",
      G: "#24a79c",
      H: "#d9548f",
      I: "#d8553f",
      J: "#4ba3c9",
      K: "#8fae38",
      L: "#6b66bd",
    },
    lots: "Mysuru|Madurai|Chennai|Kovalam|Udaipur|Jodhpur|Jaipur|Lucknow|Prayagraj|Varanasi|Puri|Andaman|Kolkata|Shimla|Lakshadweep|Srinagar|Pune|Hyderabad|Bengaluru|Goa|Amritsar|Agra|New Delhi|Mumbai",
    extras:
      "Kochi|Munnar|Alleppey|Patna|Gaya|Ranchi|Darjeeling|Manali|Surat|Vadodara|Ahmedabad|Chandigarh|Noida|Gurugram|Bandra",
  },
  au: {
    label: { vi: "Úc", en: "Australia", fr: "Australie" },
    subtitle: {
      vi: "Sydney · Melbourne · Perth · Brisbane",
      en: "Sydney · Melbourne · Perth · Brisbane",
      fr: "Sydney · Melbourne · Perth · Brisbane",
    },
    landmarkTitle: {
      vi: "Nhà Hát Cảng & Rạn San Hô",
      en: "Harbour Opera & Coral Reef",
      fr: "Opéra du port et récif corallien",
    },
    lawnBase: "#b4b85a",
    lawnStripe: "#c1c467",
    plazaFill: "#f3e6cc",
    plazaRing: "#d98d54",
    waterColor: "#1fb3c9",
    treePalette: ["#7d9a58", "#93ab62", "#5f8450"],
    flowerPalette: ["#e8c02e", "#e5533d", "#fff6dc", "#f59f5a"],
    boardRimLight: "#a9502c",
    boardRimDark: "#6c2f1a",
    regionColors: {
      A: "#3f86cc",
      B: "#ef8433",
      C: "#5aa866",
      D: "#8c80b4",
      E: "#a5705a",
      F: "#e6b625",
      G: "#1fa8a4",
      H: "#dd6a9e",
      I: "#d14f3c",
      J: "#48a4d6",
      K: "#8db044",
      L: "#6470c0",
    },
    lots: "Darwin|Katherine|Alice Springs|Broome|Cairns|Townsville|Brisbane|Barossa|Glenelg|Adelaide|Hobart|Whitsunday|Launceston|Ballarat|Byron Bay|Geelong|Bunbury|Fremantle|Perth|Bondi|Newcastle|Canberra|Melbourne|Sydney",
    extras:
      "Mackay|Rockhampton|Noosa|Mildura|Bendigo|Albury|Devonport|Torquay|Albany|Esperance|Kalgoorlie|Wollongong|Parramatta|Manly|Gold Coast",
  },
  ae: {
    label: { vi: "UAE", en: "Emirates", fr: "Émirats" },
    subtitle: {
      vi: "Dubai · Abu Dhabi · Sharjah · Al Ain",
      en: "Dubai · Abu Dhabi · Sharjah · Al Ain",
      fr: "Dubaï · Abou Dabi · Charjah · Al Ain",
    },
    landmarkTitle: {
      vi: "Tháp Chọc Trời & Ốc Đảo Cọ",
      en: "Sky Tower & Palm Oasis",
      fr: "Tour géante et oasis de palmiers",
    },
    lawnBase: "#7cc07a",
    lawnStripe: "#8bcb87",
    plazaFill: "#fbf3e4",
    plazaRing: "#d8bd8a",
    waterColor: "#2cc0cf",
    treePalette: ["#4c9a58", "#68ad5f", "#38824e"],
    flowerPalette: ["#e0589c", "#fffaf0", "#f0b83f", "#f59f7a"],
    boardRimLight: "#c9a46a",
    boardRimDark: "#8c6a3c",
    regionColors: {
      A: "#4a94d0",
      B: "#ee8d42",
      C: "#4fae77",
      D: "#9384bd",
      E: "#b27f63",
      F: "#e2b534",
      G: "#19a596",
      H: "#d96a93",
      I: "#d65f4a",
      J: "#4fb0cf",
      K: "#94b552",
      L: "#6c74c4",
    },
    lots: "Kalba|Dibba|Fujairah|Khor Fakkan|Al Dhaid|Ajman|Sharjah|Hatta|Liwa|Al Ain|Masdar|Sir Bani Yas|Yas|Al Reem|Saadiyat|Corniche|Deira|Al Fahidi|Jumeirah|The Palm|Business Bay|Dubai Marina|Abu Dhabi|Dubai",
    extras:
      "RAK City|Al Hamra|Jebel Jais|Madinat Zayed|Ruwais|Ghayathi|Khalifa City|Al Maryah|Al Quoz|Al Barsha|Jebel Ali|Bluewaters|Dubai Hills|Al Satwa|Zabeel",
    vi: { 25: "Đảo Cọ" },
    fr: { 7: "Charjah", 29: "Abou Dabi", 31: "Dubaï", 25: "La Palme" },
  },
  gr: {
    label: { vi: "Hy Lạp", en: "Greece", fr: "Grèce" },
    subtitle: {
      vi: "Athens · Santorini · Mykonos · Delphi",
      en: "Athens · Santorini · Mykonos · Delphi",
      fr: "Athènes · Santorin · Mykonos · Delphes",
    },
    landmarkTitle: {
      vi: "Đền Parthenon & Vách Santorini",
      en: "Parthenon & Santorini Cliffs",
      fr: "Parthénon et falaises de Santorin",
    },
    lawnBase: "#a9bf6a",
    lawnStripe: "#b5ca78",
    plazaFill: "#f7f4ec",
    plazaRing: "#8db6dc",
    waterColor: "#2a86cf",
    treePalette: ["#7f9a5e", "#94ab6c", "#4f7a4c"],
    flowerPalette: ["#e0479c", "#c83f8f", "#fffaf0", "#ffd166"],
    boardRimLight: "#e9e5da",
    boardRimDark: "#aeb9cb",
    regionColors: {
      A: "#2f7fd0",
      B: "#f0913f",
      C: "#5cab6b",
      D: "#8e87c0",
      E: "#b0846c",
      F: "#e9bd3a",
      G: "#2aaab8",
      H: "#df62a6",
      I: "#e0644f",
      J: "#57a9e0",
      K: "#93b650",
      L: "#5f6bc9",
    },
    lots: "Xanthi|Kavala|Thessaloniki|Thassos|Ioannina|Parga|Corfu|Larissa|Volos|Meteora|Patras|Zakynthos|Olympia|Rethymno|Elafonisi|Heraklion|Corinth|Nafplio|Sparta|Mykonos|Delphi|Rhodes|Santorini|Athens",
    extras:
      "Florina|Kastoria|Veria|Lamia|Chalkida|Arachova|Kalamata|Chania|Naxos|Paros|Milos|Kos|Piraeus|Glyfada|Plaka",
    fr: {
      3: "Thessalonique",
      7: "Corfou",
      11: "Météores",
      15: "Olympie",
      19: "Héraklion",
      21: "Corinthe",
      23: "Sparte",
      26: "Delphes",
      29: "Santorin",
      31: "Athènes",
    },
  },
  br: {
    label: { vi: "Brazil", en: "Brazil", fr: "Brésil" },
    subtitle: {
      vi: "Rio de Janeiro · São Paulo · Salvador · Brasília",
      en: "Rio de Janeiro · São Paulo · Salvador · Brasília",
      fr: "Rio de Janeiro · São Paulo · Salvador · Brasília",
    },
    landmarkTitle: {
      vi: "Núi Corcovado & Bãi Copacabana",
      en: "Corcovado & Copacabana",
      fr: "Corcovado et Copacabana",
    },
    lawnBase: "#57b84c",
    lawnStripe: "#66c45a",
    plazaFill: "#f7f3ea",
    plazaRing: "#2f4048",
    waterColor: "#1fa9cf",
    treePalette: ["#2f8f4a", "#4aa84c", "#21753f"],
    flowerPalette: ["#ffd11f", "#e84f7f", "#4aa6de", "#ff8a3c"],
    boardRimLight: "#1f8a55",
    boardRimDark: "#0f5535",
    regionColors: {
      A: "#2f82d6",
      B: "#f58a2c",
      C: "#3fae62",
      D: "#8c78c6",
      E: "#b5714f",
      F: "#f0c21f",
      G: "#18aca6",
      H: "#e65799",
      I: "#e2523f",
      J: "#3fa9e2",
      K: "#97bd35",
      L: "#5a66cc",
    },
    lots: "Santarém|Belém|Manaus|Jericoacoara|Natal|Fortaleza|Recife|Vitória|Ouro Preto|Belo Horizonte|Olinda|Noronha|Salvador|Goiânia|Bonito|Brasília|Porto Alegre|Florianópolis|Curitiba|Búzios|Santos|Campinas|São Paulo|Rio de Janeiro",
    extras:
      "Palmas|Macapá|Boa Vista|Maceió|Aracaju|João Pessoa|Ilhéus|Cuiabá|Gramado|Blumenau|Foz do Iguaçu|Paraty|Niterói|Ipanema|Copacabana",
  },
  no: {
    label: { vi: "Na Uy", en: "Norway", fr: "Norvège" },
    subtitle: {
      vi: "Oslo · Bergen · Tromsø · Lofoten",
      en: "Oslo · Bergen · Tromsø · Lofoten",
      fr: "Oslo · Bergen · Tromsø · Lofoten",
    },
    landmarkTitle: {
      vi: "Nhà Thờ Gỗ Stave & Vịnh Hẹp",
      en: "Stave Church & Fjord",
      fr: "Église en bois et fjord",
    },
    lawnBase: "#e6f0f4",
    lawnStripe: "#d7e6ed",
    plazaFill: "#efe6d8",
    plazaRing: "#b7674f",
    waterColor: "#3f86ad",
    treePalette: ["#3a7058", "#4a8265", "#2c5c4b"],
    flowerPalette: ["#c23b46", "#ffffff", "#e8b13a", "#6f9fc8"],
    boardRimLight: "#8b4a3a",
    boardRimDark: "#5a2b22",
    regionColors: {
      A: "#3f7fc4",
      B: "#e8803a",
      C: "#4b9f6b",
      D: "#857cb0",
      E: "#9f6f58",
      F: "#e0ae30",
      G: "#2a9ca3",
      H: "#cf5a86",
      I: "#c9443f",
      J: "#4c9bcb",
      K: "#86a748",
      L: "#5b68b4",
    },
    lots: "Narvik|Bodø|Tromsø|Senja|Molde|Ålesund|Trondheim|Haugesund|Sandnes|Stavanger|Flåm|Geiranger|Voss|Røros|Svalbard|Lillehammer|Grimstad|Arendal|Kristiansand|Lofoten|Tønsberg|Drammen|Bergen|Oslo",
    extras:
      "Alta|Hammerfest|Kirkenes|Odda|Florø|Førde|Balestrand|Hamar|Skien|Larvik|Kongsberg|Moss|Holmenkollen|Bygdøy|Grünerløkka",
  },
  mx: {
    label: { vi: "Mexico", en: "Mexico", fr: "Mexique" },
    subtitle: {
      vi: "Mexico City · Cancún · Oaxaca · Tulum",
      en: "Mexico City · Cancún · Oaxaca · Tulum",
      fr: "Mexico · Cancún · Oaxaca · Tulum",
    },
    landmarkTitle: {
      vi: "Kim Tự Tháp Kukulkán & Giếng Cenote",
      en: "Kukulkan Pyramid & Cenote",
      fr: "Pyramide de Kukulcán et cénote",
    },
    lawnBase: "#93b458",
    lawnStripe: "#a0c064",
    plazaFill: "#f9dfae",
    plazaRing: "#e0703c",
    waterColor: "#22b5b5",
    treePalette: ["#5d9a52", "#79ac54", "#3f8052"],
    flowerPalette: ["#e8487f", "#ffb02e", "#8f5bd0", "#fffaf0"],
    boardRimLight: "#d9572f",
    boardRimDark: "#92301b",
    regionColors: {
      A: "#2f8fd0",
      B: "#f28232",
      C: "#46a866",
      D: "#8f72c0",
      E: "#b36d48",
      F: "#efb71e",
      G: "#12a8a0",
      H: "#e8488c",
      I: "#dc4a36",
      J: "#3faad8",
      K: "#95b43c",
      L: "#6460c2",
    },
    lots: "Mexicali|Tijuana|Ensenada|Los Cabos|Zacatecas|Querétaro|Guanajuato|Xalapa|Veracruz|Puebla|Campeche|Cozumel|Mérida|San Cristóbal|Huatulco|Oaxaca|León|Morelia|Guadalajara|Cancún|Taxco|Monterrey|Tulum|Mexico City",
    extras:
      "Chihuahua|Durango|Mazatlán|Villahermosa|Palenque|Tuxtla|Valladolid|Puerto Escondido|Colima|Tepic|Puerto Vallarta|Cuernavaca|Xochimilco|Polanco|Teotihuacán",
    fr: { 31: "Mexico" },
  },
  tr: {
    label: { vi: "Thổ Nhĩ Kỳ", en: "Turkey", fr: "Turquie" },
    subtitle: {
      vi: "Istanbul · Ankara · Antalya · Göreme",
      en: "Istanbul · Ankara · Antalya · Göreme",
      fr: "Istanbul · Ankara · Antalya · Göreme",
    },
    landmarkTitle: {
      vi: "Hagia Sophia & Khinh Khí Cầu Cappadocia",
      en: "Hagia Sophia & Cappadocia Balloons",
      fr: "Sainte-Sophie et ballons de Cappadoce",
    },
    lawnBase: "#8db85f",
    lawnStripe: "#9ac56c",
    plazaFill: "#f5e9d8",
    plazaRing: "#2f9fa8",
    waterColor: "#2f9fc4",
    treePalette: ["#5a9450", "#74a858", "#3d7748"],
    flowerPalette: ["#e0394f", "#ffcf3f", "#f58fb0", "#fffaf0"],
    boardRimLight: "#a8433a",
    boardRimDark: "#6d2522",
    regionColors: {
      A: "#3a84cb",
      B: "#ee8838",
      C: "#55a566",
      D: "#8a80bb",
      E: "#ab7257",
      F: "#e6b42a",
      G: "#1fa5a8",
      H: "#d9588c",
      I: "#cf4a42",
      J: "#47a2d2",
      K: "#8fb045",
      L: "#616bbf",
    },
    lots: "Samsun|Rize|Trabzon|Fethiye|Kayseri|Konya|Göreme|Edirne|Çanakkale|Bursa|Denizli|Ölüdeniz|Pamukkale|Mersin|Marmaris|Adana|Kuşadası|Ephesus|İzmir|Bodrum|Ankara|Antalya|Galata|Istanbul",
    extras:
      "Erzurum|Kars|Van|Yalova|İznik|Eskişehir|Afyon|Gaziantep|Çeşme|Alaçatı|Bergama|Side|Kadıköy|Beşiktaş|Taksim",
    vi: { 22: "Efes" },
    fr: { 22: "Éphèse" },
  },
};
