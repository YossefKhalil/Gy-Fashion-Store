export type Lang = "ar" | "en";

export type SizeStock = {
	label: string;
	stock: number;
};

export type Product = {
	slug: string;
	name: Record<Lang, string>;
	category: Record<Lang, string>;
	price: number;
	compareAt?: number;
	description: Record<Lang, string>;
	details: Record<Lang, string[]>;
	images: string[];
	sizes: SizeStock[];
	featured?: boolean;
	noonUrl: string;
	amazonUrl: string;
};

const photo = (id: string, width = 1200) =>
	`https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=85`;

const searchUrl = (marketplace: "noon" | "amazon", query: string) =>
	marketplace === "noon"
		? `https://www.noon.com/egypt-en/search/?q=${encodeURIComponent(query)}`
		: `https://www.amazon.eg/s?k=${encodeURIComponent(query)}`;

export const heroImage = photo("photo-1490481651871-ab68de25d43d", 1800);
export const storyImage = photo("photo-1441986300917-64674bd600d8", 1400);
export const lookbookImages = [
	photo("photo-1487222477894-8943e31ef7b2", 1000),
	photo("photo-1469334031218-e382a71b716b", 1000),
	photo("photo-1558769132-cb1aea458c5e", 1000),
];

export const products: Product[] = [
	{
		slug: "abeer-wool-coat",
		name: { ar: "معطف عبير", en: "Abeer Wool Coat" },
		category: { ar: "معاطف", en: "Outerwear" },
		price: 2850,
		description: {
			ar: "معطف صوف بقصة مستقيمة واسعة، صُمم ليمنحك دفء الشتاء دون أن يفقد رقّته. لون رملي محايد يناسب كل شيء في خزانتك.",
			en: "A straight-cut wool coat with a generous silhouette. Warm enough for winter, quiet enough to wear with everything. In a soft sand tone.",
		},
		details: {
			ar: ["٧٠٪ صوف، ٣٠٪ بوليستر", "قصة واسعة (Oversized)", "تنظيف جاف فقط", "صُنع في مصر"],
			en: ["70% wool, 30% polyester", "Oversized fit", "Dry clean only", "Made in Egypt"],
		},
		images: [photo("photo-1539109136881-3be0616acf4b"), photo("photo-1483985988355-763728e1935b")],
		sizes: [
			{ label: "S", stock: 1 },
			{ label: "M", stock: 1 },
			{ label: "L", stock: 1 },
		],
		featured: true,
		noonUrl: searchUrl("noon", "Abeer Wool Coat"),
		amazonUrl: searchUrl("amazon", "Abeer Wool Coat"),
	},
	{
		slug: "nour-satin-dress",
		name: { ar: "فستان نور", en: "Nour Satin Dress" },
		category: { ar: "فساتين", en: "Dresses" },
		price: 1950,
		description: {
			ar: "فستان ساتان ميدي بقصة انسيابية وحزام رفيع. لمسة من اللمعان الهادئ للمناسبات القريبة من القلب.",
			en: "A fluid midi dress in softened satin, with a fine belt and a quiet sheen. Made for the evenings that matter.",
		},
		details: {
			ar: ["ساتان بوليستر ناعم", "قصة ميدي", "حزام قابل للفك", "صُنع في مصر"],
			en: ["Soft polyester satin", "Midi length", "Removable belt", "Made in Egypt"],
		},
		images: [photo("photo-1496747611176-843222e1e57c"), photo("photo-1487222477894-8943e31ef7b2")],
		sizes: [
			{ label: "S", stock: 1 },
			{ label: "M", stock: 1 },
			{ label: "L", stock: 0 },
			{ label: "XL", stock: 0 },
		],
		featured: true,
		noonUrl: searchUrl("noon", "Nour Satin Dress"),
		amazonUrl: searchUrl("amazon", "Nour Satin Dress"),
	},
	{
		slug: "mira-knit-set",
		name: { ar: "طقم ميرا", en: "Mira Knit Set" },
		category: { ar: "أطقم", en: "Sets" },
		price: 2200,
		description: {
			ar: "طقم تريكو ناعم مكوّن من قطعتين، بلون كريمي دافئ. راحة كاملة مع حضور أنيق، من الصباح حتى المساء.",
			en: "A two-piece knit set in warm cream. Full comfort, polished enough for the whole day. Wear together, or apart.",
		},
		details: {
			ar: ["تريكو ناعم", "قطعتان: توب وبنطال", "قصة مريحة", "صُنع في مصر"],
			en: ["Soft knit", "Two pieces: top and trousers", "Relaxed fit", "Made in Egypt"],
		},
		images: [photo("photo-1529139574466-a303027c1d8b"), photo("photo-1469334031218-e382a71b716b")],
		sizes: [
			{ label: "S", stock: 2 },
			{ label: "M", stock: 2 },
			{ label: "L", stock: 0 },
		],
		featured: true,
		noonUrl: searchUrl("noon", "Mira Knit Set"),
		amazonUrl: searchUrl("amazon", "Mira Knit Set"),
	},
	{
		slug: "layla-poplin-shirt",
		name: { ar: "قميص ليلى", en: "Layla Poplin Shirt" },
		category: { ar: "قمصان", en: "Shirts" },
		price: 1250,
		description: {
			ar: "قميص بوبلين أبيض بقصة واسعة وأكمام منتفخة بلطف. القطعة التي تعود إليها كل صباح.",
			en: "A white poplin shirt with a relaxed cut and gently gathered sleeves. The piece you reach for every morning.",
		},
		details: {
			ar: ["١٠٠٪ قطن بوبلين", "قصة واسعة", "أزرار لؤلؤية", "صُنع في مصر"],
			en: ["100% cotton poplin", "Relaxed fit", "Pearl buttons", "Made in Egypt"],
		},
		images: [photo("photo-1596755094514-f87e34085b2c"), photo("photo-1483985988355-763728e1935b")],
		sizes: [
			{ label: "S", stock: 2 },
			{ label: "M", stock: 2 },
			{ label: "L", stock: 1 },
		],
		featured: true,
		noonUrl: searchUrl("noon", "Layla Poplin Shirt"),
		amazonUrl: searchUrl("amazon", "Layla Poplin Shirt"),
	},
	{
		slug: "hana-wide-leg-trousers",
		name: { ar: "بنطال هناء", en: "Hana Wide-Leg Trousers" },
		category: { ar: "بناطيل", en: "Trousers" },
		price: 1450,
		description: {
			ar: "بنطال واسع بخصر عالٍ وثنيات أمامية. قصّة تمنحك طولًا وحركة، بلون أسود عميق.",
			en: "High-waisted trousers with a wide leg and front pleats. A longer line, an easier stride. In deep black.",
		},
		details: {
			ar: ["خليط صوف ناعم", "خصر عالٍ", "ثنيات أمامية", "صُنع في مصر"],
			en: ["Soft wool blend", "High waist", "Front pleats", "Made in Egypt"],
		},
		images: [photo("photo-1594633312681-425c7b97ccd1"), photo("photo-1558769132-cb1aea458c5e")],
		sizes: [
			{ label: "S", stock: 1 },
			{ label: "M", stock: 0 },
			{ label: "L", stock: 0 },
		],
		featured: true,
		noonUrl: searchUrl("noon", "Hana Wide Leg Trousers"),
		amazonUrl: searchUrl("amazon", "Hana Wide Leg Trousers"),
	},
	{
		slug: "sahar-crepe-abaya",
		name: { ar: "عباية سحر", en: "Sahar Crepe Abaya" },
		category: { ar: "عبايات", en: "Abayas" },
		price: 2650,
		description: {
			ar: "عباية كريب سوداء بقصة منسدلة وأكمام واسعة. بساطة راقية، مصنوعة لتتحرك معك.",
			en: "A black crepe abaya with a fluid drape and generous sleeves. Refined simplicity, made to move with you.",
		},
		details: {
			ar: ["كريب بوليستر", "قصة واسعة", "أكمام واسعة", "صُنع في مصر"],
			en: ["Polyester crepe", "Relaxed cut", "Wide sleeves", "Made in Egypt"],
		},
		images: [photo("photo-1509631179647-0177331693ae"), photo("photo-1487222477894-8943e31ef7b2")],
		sizes: [
			{ label: "S", stock: 1 },
			{ label: "M", stock: 1 },
			{ label: "L", stock: 1 },
		],
		noonUrl: searchUrl("noon", "Sahar Crepe Abaya"),
		amazonUrl: searchUrl("amazon", "Sahar Crepe Abaya"),
	},
	{
		slug: "yara-ribbed-knit",
		name: { ar: "توب يارا", en: "Yara Ribbed Knit" },
		category: { ar: "تريكو", en: "Knitwear" },
		price: 950,
		description: {
			ar: "توب تريكو مضلّع بقصة ملتصقة ناعمة. طبقة أساسية دافئة، بلمسة أنيقة تناسب كل إطلالة.",
			en: "A ribbed knit top with a soft, close fit. A warm base layer with a polished edge, made for layering.",
		},
		details: {
			ar: ["خليط فيسكوز", "قصة ملتصقة", "رقبة دائرية", "صُنع في مصر"],
			en: ["Viscose blend", "Slim fit", "Round neck", "Made in Egypt"],
		},
		images: [photo("photo-1434389677669-e08b4cac3105"), photo("photo-1521572163474-6864f9cf17ab")],
		sizes: [
			{ label: "S", stock: 2 },
			{ label: "M", stock: 2 },
			{ label: "L", stock: 2 },
		],
		noonUrl: searchUrl("noon", "Yara Ribbed Knit"),
		amazonUrl: searchUrl("amazon", "Yara Ribbed Knit"),
	},
	{
		slug: "dina-maxi-skirt",
		name: { ar: "جيبة دينا", en: "Dina Maxi Skirt" },
		category: { ar: "جيبات", en: "Skirts" },
		price: 1350,
		description: {
			ar: "جيبة ماكسي بقصة مستقيمة وفتحة خلفية صغيرة. قطعة هادئة تُكمل إطلالتك اليومية.",
			en: "A straight-cut maxi skirt with a small back slit. A quiet piece that finishes the everyday.",
		},
		details: {
			ar: ["خليط كتان", "قصة مستقيمة", "فتحة خلفية", "صُنع في مصر"],
			en: ["Linen blend", "Straight cut", "Back slit", "Made in Egypt"],
		},
		images: [photo("photo-1583496661160-fb5886a0aaaa"), photo("photo-1558769132-cb1aea458c5e")],
		sizes: [
			{ label: "S", stock: 0 },
			{ label: "M", stock: 0 },
			{ label: "L", stock: 0 },
		],
		noonUrl: searchUrl("noon", "Dina Maxi Skirt"),
		amazonUrl: searchUrl("amazon", "Dina Maxi Skirt"),
	},
];

export const totalStock = (product: Product) =>
	product.sizes.reduce((sum, size) => sum + size.stock, 0);

export const stockLabel = (product: Product, lang: Lang) => {
	const total = totalStock(product);
	if (total === 0) return lang === "ar" ? "نفدت الكمية" : "Sold out";
	if (total <= 2) return lang === "ar" ? "كمية محدودة" : "Low stock";
	return lang === "ar" ? "متوفر" : "In stock";
};

export const stockTone = (product: Product) => {
	const total = totalStock(product);
	if (total === 0) return "sold-out";
	if (total <= 2) return "low";
	return "in-stock";
};

export const formatPrice = (value: number, lang: Lang) =>
	lang === "ar"
		? `${new Intl.NumberFormat("ar-EG").format(value)} ج.م`
		: `EGP ${new Intl.NumberFormat("en-EG").format(value)}`;

export const getProduct = (slug: string) => products.find((product) => product.slug === slug);

export const relatedProducts = (product: Product, limit = 3) =>
	products.filter((item) => item.slug !== product.slug && item.category.en === product.category.en).slice(0, limit);

export const fallbackRelated = (product: Product, limit = 3) =>
	products.filter((item) => item.slug !== product.slug).slice(0, limit);
