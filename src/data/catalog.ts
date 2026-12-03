import marketplace from "./marketplace.json";

export type Lang = "ar" | "en";

// Digits only (no "+"), e.g. "201223755058". Configured via PUBLIC_WHATSAPP_NUMBER
// at build time so the number is never hardcoded in source. If empty, the
// WhatsApp links are not rendered.
const whatsappNumber = String(import.meta.env.PUBLIC_WHATSAPP_NUMBER ?? "").replace(/[^\d]/g, "");

export const site = {
	name: "GY Fashion",
	legalName: "GY Fashion",
	whatsappNumber,
	github: "https://github.com/YossefKhalil/Gy-Fashion-Store",
	store: {
		amazon: "https://www.amazon.eg/s?i=merchant-items&me=AOCZPPPPEXZY4&language=en",
		noon: "https://www.noon.com/egypt-en/p-67451/",
	},
	features: {
		// Temporarily hide the 10%-off first-order promo: the Subscribe section,
		// its "العروض / Offers" nav link and its footer link. Nothing is deleted —
		// flip this to `true` to bring the whole promo back.
		offers: false,
	},
} as const;

export type ColorId = "orange" | "red" | "pink" | "navy" | "navy-red";

/** A size cell's state: in stock, nearly gone, or not available. */
export type StockState = "in" | "low" | "out";

export type Colorway = {
	/** Machine id, also used for the swatch. */
	id: ColorId;
	/** "01" … "05". */
	index: string;
	name: Record<Lang, string>;
	/** Full-bleed colour field behind the object. */
	bg: string;
	/** Swatch fill. */
	chip: string;
	/** Transparent PNG cutout. */
	image: string;
	alt: Record<Lang, string>;
	price: number;
	amazonUrl?: string;
	noonUrl?: string;
	/**
	 * Manual per-size stock snapshot, read from each marketplace on 2026-12-03.
	 * Amazon reports per size; noon only reports listing-level stock, so every
	 * size carries the same state there. Keys are the size labels ("1".."4").
	 */
	stock?: {
		amazon?: Partial<Record<string, StockState>>;
		noon?: Partial<Record<string, StockState>>;
	};
	/** Extra marketplace photos, shown as a gallery under the main cutout. */
	photos?: string[];
};

export const product = {
	line: { ar: "جاكيت أطفالي شتوي", en: "Kids' Winter Jacket" },
	drop: { ar: "GY FASHION", en: "GY FASHION" },
	price: 500,
} as const;

// Marketplace links, built from src/data/marketplace.json so the SKUs/ASINs
// live in one place (the live-stock script reads the same file).
const noonSkus = marketplace.noon.skus as Partial<Record<ColorId, string>>;
const amazonAsins = marketplace.amazon.asins as Record<string, string | undefined>;
const noonUrl = (id: ColorId) =>
	noonSkus[id]
		? `https://www.noon.com/egypt-en/${marketplace.noon.slug}/${noonSkus[id]}/p/`
		: undefined;
const amazonUrl = (id: ColorId) =>
	amazonAsins[id] ? `https://www.amazon.eg/-/en/dp/${amazonAsins[id]}/` : undefined;

export const colorways: Colorway[] = [
	{
		id: "orange",
		index: "01",
		name: { ar: "برتقالي", en: "Orange" },
		bg: "#8f4a2f",
		chip: "#d9743f",
		image: "/products/puffer-orange.webp",
		alt: { ar: "جاكيت أطفالي شتوي باللون البرتقالي", en: "Kids' winter jacket in orange" },
		price: 500,
		amazonUrl: amazonUrl("orange"),
		noonUrl: noonUrl("orange"),
		// Amazon: 2/3 & 3/4 = 1 left, 4/5 = 2 left, no 1/2. noon: listing 1 left.
		stock: {
			amazon: { "1": "out", "2": "low", "3": "low", "4": "low" },
			noon: { "1": "low", "2": "low", "3": "low", "4": "low" },
		},
		photos: [
			"/products/gallery/orange-1.jpg",
			"/products/gallery/orange-2.jpg",
			"/products/gallery/orange-3.jpg",
		],
	},
	{
		id: "red",
		index: "02",
		name: { ar: "أحمر", en: "Red" },
		bg: "#6f2b2d",
		chip: "#b04345",
		image: "/products/puffer-red.webp",
		alt: { ar: "جاكيت أطفالي شتوي باللون الأحمر", en: "Kids' winter jacket in red" },
		price: 500,
		amazonUrl: amazonUrl("red"),
		noonUrl: noonUrl("red"),
		// Amazon: 2/3 = 2 left, 3/4 & 4/5 = 1 left, no 1/2. noon: listing 1 left.
		stock: {
			amazon: { "1": "out", "2": "low", "3": "low", "4": "low" },
			noon: { "1": "low", "2": "low", "3": "low", "4": "low" },
		},
		photos: [
			"/products/gallery/red-1.jpg",
			"/products/gallery/red-2.jpg",
			"/products/gallery/red-3.jpg",
		],
	},
	{
		id: "pink",
		index: "03",
		name: { ar: "وردي", en: "Pink" },
		bg: "#7d3550",
		chip: "#c4608a",
		image: "/products/puffer-pink.webp",
		alt: { ar: "جاكيت أطفالي شتوي باللون الوردي", en: "Kids' winter jacket in pink" },
		price: 500,
		amazonUrl: amazonUrl("pink"),
		noonUrl: noonUrl("pink"),
		// Amazon (fur-lined): 2/3 & 3/4 = 1 left, no 1/2 or 4/5. noon: listing 1 left.
		stock: {
			amazon: { "1": "out", "2": "low", "3": "low", "4": "out" },
			noon: { "1": "low", "2": "low", "3": "low", "4": "low" },
		},
		photos: [
			"/products/gallery/pink-1.jpg",
			"/products/gallery/pink-2.jpg",
			"/products/gallery/pink-3.jpg",
		],
	},
	{
		id: "navy",
		index: "04",
		name: { ar: "كحلي", en: "Navy" },
		bg: "#121a2b",
		chip: "#3d5a8f",
		image: "/products/puffer-navy.webp",
		alt: { ar: "جاكيت أطفالي شتوي باللون الكحلي", en: "Kids' winter jacket in navy" },
		price: 500,
		amazonUrl: amazonUrl("navy"),
		noonUrl: noonUrl("navy"),
		// Amazon: 2/3 = 1 left, 3/4 = 4 left, no 1/2 or 4/5. noon: listing 2 left.
		stock: {
			amazon: { "1": "out", "2": "low", "3": "low", "4": "out" },
			noon: { "1": "low", "2": "low", "3": "low", "4": "low" },
		},
		photos: [
			"/products/gallery/navy-1.jpg",
			"/products/gallery/navy-2.jpg",
			"/products/gallery/navy-3.jpg",
		],
	},
	{
		id: "navy-red",
		index: "05",
		// Same navy listing as 04, alternate lining option.
		name: { ar: "كحلي أحمر", en: "Navy Red" },
		bg: "#121a2b",
		chip: "#4b3352",
		image: "/products/puffer-navy-red.webp",
		alt: {
			ar: "جاكيت أطفالي شتوي باللون الكحلي ببطانة حمراء",
			en: "Kids' winter jacket in navy with red lining",
		},
		price: 500,
		amazonUrl: amazonUrl("navy-red"),
		noonUrl: noonUrl("navy-red"),
	},
];

/** Intrinsic cutout sizes, used for width/height so the layout never jumps. */
export const imageDims: Record<ColorId, [number, number]> = {
	orange: [1204, 1246],
	red: [1205, 1237],
	pink: [1200, 1253],
	navy: [1189, 1251],
	"navy-red": [1058, 1208],
};

/** Canonical product-page path for a colourway in either language. */
export const productHref = (id: ColorId, lang: Lang) =>
	lang === "ar" ? `/product/${id}/` : `/en/product/${id}/`;

export type SizeRow = {
	id: string;
	label: Record<Lang, string>;
	age: Record<Lang, string>;
	length: number;
	chest: number;
};

export const sizes: SizeRow[] = [
	{ id: "size-1", label: { ar: "١", en: "1" }, age: { ar: "١–٢", en: "1–2" }, length: 41, chest: 32 },
	{ id: "size-2", label: { ar: "٢", en: "2" }, age: { ar: "٢–٣", en: "2–3" }, length: 45, chest: 36 },
	{ id: "size-3", label: { ar: "٣", en: "3" }, age: { ar: "٣–٤", en: "3–4" }, length: 48, chest: 40 },
	{ id: "size-4", label: { ar: "٤", en: "4" }, age: { ar: "٤–٥", en: "4–5" }, length: 51, chest: 44 },
];

export const copy = {
	ar: {
		lang: "ar",
		dir: "rtl",
		meta: {
			title: "GY Fashion",
			description: "جاكيت أطفالي شتوي. أربعة ألوان وخمسة خيارات. متوفر على نون وأمازون.",
		},
		skip: "تخطَّ إلى المحتوى",
		nav: {
			piece: "تسوّق",
			archive: "المقاسات",
			sizes: "العروض",
			stockists: "تواصل",
		},
		langLabel: "English",
		langHref: "/en/",
		more: "معلومات أكثر",
		swipe: "اسحب",
		stageAria: "عرض ألوان الجاكيت",
		prev: "اللون السابق",
		next: "اللون التالي",
		swatchLabel: "اختر اللون",
		openMenu: "افتح التفاصيل",
		closeMenu: "إغلاق",
		drawer: {
			size: "المقاس",
			age: "العمر",
			length: "الطول",
			chest: "الصدر",
			unit: "سم",
			amazon: "اشترِ من أمازون",
			noon: "اشترِ من نون",
			whatsapp: "اسأل على واتساب",
			cod: "الدفع عند الاستلام حسب المنصة",
		},
		shop: {
			eyebrow: "GY FASHION",
			title: "جاكيت أطفالي شتوي",
			lead: "أربعة ألوان وخمسة خيارات، مقاسات من ١ إلى ٤. متوفر على نون وأمازون.",
			more: "التفاصيل",
			scroll: "تسوّق",
			sizesTitle: "دليل المقاسات",
			sizesLead: "الطول والصدر بالسنتيمتر.",
			sizesNote: "بين مقاسين؟ اختر الأكبر.",
			soldOn: "نون · أمازون",
			allColours: "كل الألوان",
		},
		subscribe: {
			eyebrow: "خصم ١٠٪",
			title: "خصم ١٠٪\nعلى أول طلب.",
			lead: "اكتب إيميلك وخد كود الخصم.",
			emailLabel: "البريد الإلكتروني",
			emailPlaceholder: "name@example.com",
			button: "اعرف الكود",
			invalid: "اكتب إيميل صحيح.",
			failed: "تعذّر الحفظ. جرّب تاني.",
			successTitle: "كودك جاهز",
			successBody: "استخدمه عند أول طلب على نون أو أمازون.",
			codeLabel: "كود الخصم",
			copy: "انسخ الكود",
			copied: "تم النسخ",
			contact: "محتاج مساعدة؟ كلّمنا على واتساب",
			privacy: "بنستخدم إيميلك للعروض بس. مش بنبيعه.",
		},
		footer: {
			tagline: "جاكيتات أطفال شتوية. متوفرة على نون وأمازون.",
			shop: "تسوّق",
			sizes: "المقاسات",
			buy: "اشتري",
			contact: "تواصل",
			whatsapp: "واتساب",
			amazon: "أمازون",
			noon: "نون",
			top: "إلى الأعلى",
			openSource: "موقع مفتوح المصدر",
			rights: "© ٢٠٢٦ GY Fashion. جميع الحقوق محفوظة.",
		},
		productPage: {
			back: "كل الألوان",
			description: "جاكيت أطفالي شتوي بغطاء رأس مبطّن بالفرو، وبطانة موهير دافئة، وسحّاب أمامي، وجيبان بسوستة، بأربعة ألوان وخمسة خيارات ومقاسات من ١ إلى ٤.",
			colour: "اللون",
			gallery: "صور المنتج",
			details: "التفاصيل",
			amazon: "اشتري من أمازون",
			noon: "اشتري من نون",
			whatsapp: "اسأل على واتساب",
			priceNote: "السعر على المنصة",
			sizeNote: "بين مقاسين؟ اختر الأكبر.",
			availableSizes: "المقاسات المتاحة",
			sizesShort: "المقاسات",
			viewGuide: "عرض دليل المقاسات",
			selectSize: "اختر مقاسك",
			sizeLabel: "مقاس",
			inStock: "متوفر",
			lowStock: "آخر قطعة",
			soldOut: "غير متوفر",
			stockNote: "التوفر النهائي على المنصة",
		},
		price: (value: number) => `${new Intl.NumberFormat("ar-EG").format(value)} ج.م`,
		index: (current: string, total: string) => `${current} / ${total}`,
		announce: (name: string) => `اللون ${name}`,
	},
	en: {
		lang: "en",
		dir: "ltr",
		meta: {
			title: "GY Fashion",
			description: "The Kids' Winter Jacket. Four colours, five options. Available on noon and Amazon.",
		},
		skip: "Skip to content",
		nav: {
			piece: "Shop",
			archive: "Sizes",
			sizes: "Offers",
			stockists: "Contact",
		},
		langLabel: "العربية",
		langHref: "/",
		more: "More info",
		swipe: "Swipe",
		stageAria: "Colourway viewer",
		prev: "Previous colour",
		next: "Next colour",
		swatchLabel: "Choose colour",
		openMenu: "Open details",
		closeMenu: "Close",
		drawer: {
			size: "Size",
			age: "Age",
			length: "Length",
			chest: "Chest",
			unit: "cm",
			amazon: "Buy on Amazon",
			noon: "Buy on noon",
			whatsapp: "Ask on WhatsApp",
			cod: "Cash on delivery where available",
		},
		shop: {
			eyebrow: "GY FASHION",
			title: "Kids' Winter Jacket",
			lead: "Four colours, five options, sizes 1–4. Available on noon and Amazon.",
			more: "Details",
			scroll: "Shop",
			sizesTitle: "Size guide",
			sizesLead: "Length and chest in centimetres.",
			sizesNote: "Between sizes? Take the larger.",
			soldOn: "noon · Amazon",
			allColours: "All colours",
		},
		subscribe: {
			eyebrow: "10% OFF",
			title: "10% off\nyour first order.",
			lead: "Enter your email and get your code.",
			emailLabel: "Email address",
			emailPlaceholder: "name@example.com",
			button: "Get my code",
			invalid: "Enter a valid email.",
			failed: "Couldn't save that. Try again.",
			successTitle: "Your code is ready",
			successBody: "Use it on your first order on noon or Amazon.",
			codeLabel: "Your code",
			copy: "Copy code",
			copied: "Copied",
			contact: "Need help? Message us on WhatsApp",
			privacy: "We use your email for offers only. We never sell it.",
		},
		footer: {
			tagline: "Kids' winter jackets. Available on noon and Amazon.",
			shop: "Shop",
			sizes: "Sizes",
			buy: "Buy",
			contact: "Contact",
			whatsapp: "WhatsApp",
			amazon: "Amazon",
			noon: "noon",
			top: "Back to top",
			openSource: "Open source",
			rights: "© 2026 GY Fashion. All rights reserved.",
		},
		productPage: {
			back: "All colours",
			description: "A hooded kids' winter jacket with a fur-trimmed hood, warm mohair lining, front zip and two zipped pockets, in four colours and five options, sizes 1–4.",
			colour: "Colour",
			gallery: "Product photos",
			details: "Details",
			amazon: "Buy on Amazon",
			noon: "Buy on noon",
			whatsapp: "Ask on WhatsApp",
			priceNote: "Price on the marketplace",
			sizeNote: "Between sizes? Take the larger.",
			availableSizes: "Available sizes",
			sizesShort: "Sizes",
			viewGuide: "View size guide",
			selectSize: "Choose your size",
			sizeLabel: "Size",
			inStock: "In stock",
			lowStock: "Last one",
			soldOut: "Sold out",
			stockNote: "Final availability on the marketplace",
		},
		price: (value: number) => `EGP ${new Intl.NumberFormat("en-EG").format(value)}`,
		index: (current: string, total: string) => `${current} / ${total}`,
		announce: (name: string) => `Colour ${name}`,
	},
} as const;

export type Copy = (typeof copy)["ar"];

export const getCopy = (lang: Lang) => copy[lang] as unknown as Copy;

export const formatPrice = (value: number, lang: Lang) => getCopy(lang).price(value);

export const whatsappHref = (lang: Lang, number = site.whatsappNumber) => {
	if (!number) return "";
	const message = lang === "ar" ? "مرحبًا GY، أحتاج مساعدة في المقاس." : "Hi GY, I need help with sizing.";
	return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
};
