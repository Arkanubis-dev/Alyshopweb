export const NAV_ICONS = {
  home: "/icons/nav-home.png",
  categories: "/icons/nav-categories.png",
  favorites: "/icons/nav-favorites.png",
  cart: "/icons/nav-cart.png",
  account: "/icons/nav-account.png",
} as const;

const CATEGORY_ICON_RULES: Array<{ keywords: string[]; src: string }> = [
  { keywords: ["hogar", "cocina", "decoracion"], src: "/icons/cat-hogar.png" },
  { keywords: ["belleza", "cuidado", "cosmetic", "maquillaje", "skincare"], src: "/icons/cat-belleza.png" },
  { keywords: ["tecnologia", "tech", "electronica", "accesorio"], src: "/icons/cat-tecnologia.png" },
  { keywords: ["juguete", "juego", "gamer"], src: "/icons/cat-juguetes.png" },
  { keywords: ["papeleria", "oficina", "escolar"], src: "/icons/cat-papeleria.png" },
  { keywords: ["mascota", "pet", "perro", "gato"], src: "/icons/cat-mascotas.png" },
  { keywords: ["perfum", "fragancia", "locion"], src: "/icons/cat-perfumes.png" },
  { keywords: ["sex", "adult", "intimo", "erotic"], src: "/icons/cat-sexshop-v2.png" },
];

function normalizeText(value?: string | null): string {
  if (!value) return "";
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

const LEGACY_OVERRIDDEN_URLS = new Set([
  "https://iapvjjgirgculjdbycvc.supabase.co/storage/v1/object/public/products/1791331054463-r7rpd9.jpg",
]);

export function getCustomCategoryIcon(category: {
  slug?: string;
  name?: string;
  icon?: string;
  image_url?: string | null;
}): string | null {
  if (category.image_url && !LEGACY_OVERRIDDEN_URLS.has(category.image_url.trim())) {
    return category.image_url;
  }

  const haystack = `${normalizeText(category.slug)} ${normalizeText(category.name)} ${normalizeText(category.icon)}`;

  for (const rule of CATEGORY_ICON_RULES) {
    if (rule.keywords.some((kw) => haystack.includes(kw))) {
      return rule.src;
    }
  }

  return null;
}
