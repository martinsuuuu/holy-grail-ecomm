// Client-safe constants and types for the site theme/content editor.
// No database imports here — this file is imported by client components
// (admin editor UI, Navbar, Footer) as well as the server layout.

export type PrimaryScale = Record<
  '50' | '100' | '200' | '300' | '400' | '500' | '600' | '700' | '800' | '900',
  string
>;

export interface ThemePreset {
  id: string;
  name: string;
  description: string;
  swatches: [string, string, string]; // [espresso, primary500, cream] for the preview chip
  colors: {
    primary: PrimaryScale;
    espresso: string;
    cream: string;
  };
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'emerald-gold',
    name: 'Emerald & Gold',
    description: "Holy Grail's signature deep green and gold",
    swatches: ['#0B3D2E', '#C6A15B', '#FFFFFF'],
    colors: {
      primary: {
        '50': '#FBF7F0', '100': '#F6EDDC', '200': '#ECDBB5', '300': '#DFC48A', '400': '#D3AF6C',
        '500': '#C6A15B', '600': '#B08A45', '700': '#8F6E37', '800': '#6E552C', '900': '#524121',
      },
      espresso: '#0B3D2E',
      cream: '#FFFFFF',
    },
  },
  {
    id: 'midnight-gold',
    name: 'Midnight & Gold',
    description: 'High-contrast black and gold editorial',
    swatches: ['#111111', '#C6A15B', '#FFFFFF'],
    colors: {
      primary: {
        '50': '#FBF7F0', '100': '#F6EDDC', '200': '#ECDBB5', '300': '#DFC48A', '400': '#D3AF6C',
        '500': '#C6A15B', '600': '#B08A45', '700': '#8F6E37', '800': '#6E552C', '900': '#524121',
      },
      espresso: '#111111',
      cream: '#FFFFFF',
    },
  },
  {
    id: 'burgundy-rosegold',
    name: 'Burgundy & Rose Gold',
    description: 'Deep wine with warm rose-gold accents',
    swatches: ['#5C1A32', '#C07752', '#FFFBF9'],
    colors: {
      primary: {
        '50': '#FBF3F0', '100': '#F5E2DB', '200': '#E8C3B4', '300': '#D9A48C', '400': '#CC8B6C',
        '500': '#C07752', '600': '#A6613F', '700': '#854D33', '800': '#653A26', '900': '#452919',
      },
      espresso: '#5C1A32',
      cream: '#FFFBF9',
    },
  },
  {
    id: 'navy-champagne',
    name: 'Navy & Champagne',
    description: 'Deep navy with soft champagne highlights',
    swatches: ['#101F3A', '#C6A756', '#FFFFFF'],
    colors: {
      primary: {
        '50': '#FBF9F2', '100': '#F5EFDC', '200': '#E9DCB4', '300': '#DCC88C', '400': '#D2B96E',
        '500': '#C6A756', '600': '#A88C43', '700': '#836B35', '800': '#615027', '900': '#40361A',
      },
      espresso: '#101F3A',
      cream: '#FFFFFF',
    },
  },
  {
    id: 'charcoal-silver',
    name: 'Charcoal & Silver',
    description: 'Understated charcoal with platinum tones',
    swatches: ['#232323', '#9A9A89', '#FFFFFF'],
    colors: {
      primary: {
        '50': '#F7F7F6', '100': '#EDEDEA', '200': '#D9D9D2', '300': '#C3C3B8', '400': '#AEAE9F',
        '500': '#9A9A89', '600': '#7E7E6F', '700': '#626255', '800': '#47473D', '900': '#2C2C26',
      },
      espresso: '#232323',
      cream: '#FFFFFF',
    },
  },
];

/** A font that can independently be picked for headings or body text. All
 *  four are always loaded (see app/layout.tsx) so switching is instant —
 *  no extra network fetch. */
export interface FontOption {
  id: string;
  name: string;
  description: string;
  cssVar: string;
  /** Tailwind class used only to render this option's own label in the picker. */
  previewClass: string;
}

export const FONT_OPTIONS: FontOption[] = [
  { id: 'archivo', name: 'Archivo', description: 'Bold geometric sans-serif', cssVar: '--font-archivo', previewClass: 'font-black' },
  { id: 'playfair', name: 'Playfair Display', description: 'Classic editorial serif', cssVar: '--font-playfair', previewClass: 'font-bold' },
  { id: 'poppins', name: 'Poppins', description: 'Modern geometric sans-serif', cssVar: '--font-poppins', previewClass: 'font-bold' },
  { id: 'inter', name: 'Inter', description: 'Clean neutral sans-serif', cssVar: '--font-body', previewClass: 'font-semibold' },
];

/** One slide of the shop hero carousel. When `image` is empty, the site
 *  falls back to auto-sampling one product photo per brand/category —
 *  see app/shop/page.tsx. */
export interface HeroSlide {
  id: string;
  image: string | null;
  /** Uploaded hero video (Vercel Blob URL), capped at 10 seconds. Takes over
   *  from `image` when set — `image` still shows while the video loads. */
  video: string | null;
  eyebrow: string;
  caption: string;
  subcaption: string;
  /** Optional click-through, e.g. "/shop?category=Chanel". Blank = not clickable. */
  link: string;
}

export interface TrustItem {
  label: string;
  desc: string;
}

export interface QuickAction {
  label: string;
  desc: string;
  href: string;
}

export interface StatItem {
  value: string;
  label: string;
}

export interface Testimonial {
  id: string;
  name: string;
  text: string;
  rating: number;
  /** Photo of the product the customer bought/selected. */
  image: string;
  productName: string;
}

export interface VideoItem {
  id: string;
  /** Direct video file URL (mp4). */
  url: string;
  title: string;
  caption: string;
}

export interface CareerOpening {
  id: string;
  title: string;
  location: string;
  /** Plain description of the role — no application flow, this is
   *  informational only. Applicants are directed to email in. */
  description: string;
}

export interface FaqItem {
  id: string;
  /** Section grouping (e.g. "Shipping & Delivery"). Blank = ungrouped. */
  category: string;
  question: string;
  answer: string;
}

export interface SiteConfig {
  themePresetId: string;
  headingFontId: string;
  bodyFontId: string;
  announcementEnabled: boolean;
  announcementMessages: string[];

  // Shop hero
  heroEyebrow: string;
  heroHeadline: string;
  heroSubtext: string;
  /** Custom carousel slides. Empty = auto-generated from product photos. */
  heroSlides: HeroSlide[];

  // Quick action cards, directly under the hero
  quickActions: QuickAction[];

  /** Temporarily stops showroom appointment bookings (page shows a notice, API refuses new bookings). */
  appointmentsPaused: boolean;

  // Trust strip (4 fixed icons: ShieldCheck, Lock, Truck, MessageCircle)
  trustItems: TrustItem[];

  // Personal sourcing / concierge section
  sourcingEyebrow: string;
  sourcingHeadline: string;
  sourcingText: string;
  sourcingImage: string;

  // Shop by brand grid
  showBrandGrid: boolean;
  brandGridEyebrow: string;
  brandGridHeading: string;
  brandGridSubheading: string;

  /** Custom images for the "Shop by Categories" nav panel, keyed by item
   *  type (Jewelries/Watches/Apparels/Bags). A type with no entry here
   *  falls back to an auto-sampled photo from that type's products. */
  categoryImages: Record<string, string>;

  // Video carousel — a row of playable clips, shown between the brand grid
  // and the stats band
  videosEyebrow: string;
  videosHeading: string;
  videos: VideoItem[];

  // "By the numbers" social-proof band
  statsEyebrow: string;
  statsItems: StatItem[];

  // Customer feedback / testimonials, shown right below the stats band
  testimonialsEyebrow: string;
  testimonialsHeading: string;
  testimonials: Testimonial[];

  // Bottom "Experience" CTA section
  ctaEyebrow: string;
  ctaHeadline: string;
  ctaText: string;

  // Careers panel, shown near the bottom of the site, just above the footer.
  // Informational only — no application flow, just open-role descriptions
  // and an email address to apply to.
  careersEyebrow: string;
  careersHeading: string;
  careersIntro: string;
  careersEmail: string;
  careers: CareerOpening[];

  footerTagline: string;

  /** Textured overlay behind the dark (espresso) sections — the CTA card
   *  and the footer — instead of a flat color. */
  themeTextureEnabled: boolean;

  // FAQ page — admin can either edit entries directly or upload a .docx to
  // replace the whole list in one go (see /api/admin/faq/parse).
  faqIntro: string;
  faqs: FaqItem[];
}

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  themePresetId: 'emerald-gold',
  headingFontId: 'archivo',
  bodyFontId: 'inter',
  announcementEnabled: true,
  announcementMessages: [
    'Free authentication on every piece',
    'New arrivals added weekly',
    'Personal shopping pre-orders now open',
  ],

  heroEyebrow: 'Curated. Authenticated.',
  heroHeadline: 'HOLY GRAIL',
  heroSubtext: "From the first mile to the final arrival — discover great deals across all our categories.",
  heroSlides: [],

  quickActions: [
    { label: 'Browse the Collection', desc: 'Explore every piece currently on hand and ready to ship.', href: '/shop#collection' },
    { label: 'Request Personal Shopping', desc: "Send us the piece you want — we'll source it on your behalf.", href: '/contact' },
    { label: 'Talk to a Concierge', desc: 'Get a personal recommendation from our sales team.', href: '/contact' },
    { label: 'Book an Appointment', desc: 'Reserve an hourly slot for a private showroom viewing.', href: '/appointments' },
  ],

  trustItems: [
    { label: 'Authenticity Checked', desc: 'Condition & provenance verified' },
    { label: 'Secure Reservation', desc: 'Deposit-based checkout' },
    { label: 'Personal Shopping', desc: 'We source it on request' },
    { label: 'Sales Concierge', desc: 'Personal assistance, always' },
  ],

  sourcingEyebrow: 'Personal Sourcing',
  sourcingHeadline: "Can't Find the Piece You Want?",
  sourcingText: "Our Personal Shopping Service sources specific pieces on your behalf when they're not already in stock, backed by a dedicated sales concierge from inquiry to delivery.",
  sourcingImage: 'https://images.unsplash.com/photo-1589731119540-c4586781dae1?w=1000&q=80',

  appointmentsPaused: false,
  showBrandGrid: true,
  brandGridEyebrow: 'Our Grails',
  brandGridHeading: 'Shop by Brand',
  brandGridSubheading: 'Curated houses, authenticated pieces',
  categoryImages: {},

  statsEyebrow: 'By The Numbers',
  statsItems: [
    { value: '500+', label: 'Pieces Authenticated' },
    { value: '1,200+', label: 'Happy Clients' },
    { value: '5+', label: 'Years Curating' },
    { value: '24h', label: 'Average Response' },
  ],

  testimonialsEyebrow: 'Customer Feedback',
  testimonialsHeading: 'What Our Clients Say',
  testimonials: [
    {
      id: 'testimonial-1',
      name: 'Andrea L.',
      text: "The Saddle Bag arrived exactly as photographed — authentication paperwork included and the leather smells brand new. Deposit-based checkout made me nervous at first but the concierge kept me updated the whole way.",
      rating: 5,
      image: 'https://images.unsplash.com/photo-1566150905458-1bf1fc113f0d?w=600&q=80',
      productName: 'Dior Saddle Bag',
    },
    {
      id: 'testimonial-2',
      name: 'Marco R.',
      text: "Sourced my Submariner through their personal shopping service after striking out everywhere else locally. Took about two weeks and every detail matched what I asked for — hardware, box, papers.",
      rating: 5,
      image: 'https://images.unsplash.com/photo-1758071348980-d1eed770f34f?w=1000&q=80',
      productName: 'Rolex Submariner Date',
    },
    {
      id: 'testimonial-3',
      name: 'Sophia T.',
      text: "This is my third piece from Holy Grail and the quality check is consistently thorough. The Classic Flap had a tiny scuff they actually flagged before I even asked — appreciated the honesty.",
      rating: 4,
      image: 'https://images.unsplash.com/photo-1566150905458-1bf1fc113f0d?w=600&q=80',
      productName: 'Chanel Classic Flap Medium',
    },
    {
      id: 'testimonial-4',
      name: 'Julia M.',
      text: "Ordered the Love Bracelet as a gift and they packaged it beautifully with authentication card and receipt copy. Delivery was faster than the estimate too.",
      rating: 5,
      image: 'https://images.unsplash.com/photo-1758995115643-1e8348bfde39?w=1000&q=80',
      productName: 'Cartier Love Bracelet',
    },
  ],

  videosEyebrow: 'See It In Person',
  videosHeading: 'Watch & Discover',
  videos: [
    {
      id: 'video-1',
      url: 'https://videos.pexels.com/video-files/6649430/6649430-sd_960_506_25fps.mp4',
      title: 'In the Boutique',
      caption: 'A closer look at how each piece is presented before it ships.',
    },
    {
      id: 'video-2',
      url: 'https://videos.pexels.com/video-files/5815082/5815082-hd_1920_1080_25fps.mp4',
      title: 'Gold Detailing',
      caption: 'The kind of craftsmanship our authentication team checks for.',
    },
  ],

  ctaEyebrow: 'Every Order',
  ctaHeadline: 'The Holy Grail Experience',
  ctaText: 'Every order is backed by the same standard of care, from first inquiry to final delivery.',

  careersEyebrow: 'Join Our Team',
  careersHeading: 'Careers at Holy Grail',
  careersIntro: "We're always glad to hear from people who share our appreciation for rare and exceptional luxury pieces. Have a look at our current openings below.",
  careersEmail: '',
  careers: [
    {
      id: 'career-1',
      title: 'Personal Shopping Associate',
      location: 'Mandaluyong City, Philippines',
      description: 'Work directly with clients to source specific pieces on request, from first inquiry through delivery. Strong product knowledge across major luxury houses and a client-first attitude required.',
    },
    {
      id: 'career-2',
      title: 'Authentication & Inventory Specialist',
      location: 'Mandaluyong City, Philippines',
      description: 'Inspect, document, and catalog incoming pieces for condition and authenticity. Background in luxury goods, resale, or a related field preferred.',
    },
  ],

  themeTextureEnabled: true,

  footerTagline: 'Sign up to receive exclusive content and updates on new arrivals.',

  faqIntro: "Welcome to Holy Grail! We're here to make your luxury shopping experience effortless and enjoyable. Find answers to our most frequently asked questions below.",
  faqs: [
    { id: 'faq-1', category: 'About Holy Grail', question: 'Are your luxury items authentic?', answer: 'Absolutely! At Holy Grail, authenticity is our priority. Every luxury item undergoes a careful authentication process through our in-house experts and trusted third-party authentication services, including Entrupy and Legit Grails, as applicable. Shop with confidence knowing that authenticity is at the heart of everything we do.' },
    { id: 'faq-2', category: 'About Holy Grail', question: 'Are your items brand new or pre-loved?', answer: 'We specialize in carefully curated pre-loved luxury items, but we may also offer brand-new and unused pieces. Each product listing includes its condition and details to help you shop confidently.' },
    { id: 'faq-3', category: 'About Holy Grail', question: 'Do your items come with original boxes, dust bags, and authenticity cards?', answer: 'Inclusions vary depending on the item. Please check the product description for the specific accessories included with your purchase.' },
    { id: 'faq-4', category: 'Ordering & Reservations', question: 'How can I place an order?', answer: "Shopping with us is easy! Browse our collection, select your favorite luxury piece, add it to your cart, and proceed to checkout. Found your Holy Grail? Shop now before it's gone!" },
    { id: 'faq-5', category: 'Ordering & Reservations', question: 'Can I reserve an item?', answer: 'Yes! We offer a 24-hour reservation period, subject to availability and confirmation by our team.' },
    { id: 'faq-6', category: 'Ordering & Reservations', question: 'Can I request additional photos or videos of an item?', answer: "Of course! We're happy to provide additional photos or videos whenever available so you can take a closer look before purchasing. Simply message our team for assistance." },
    { id: 'faq-7', category: 'Ordering & Reservations', question: 'What is a "Personal Shopping Service" item?', answer: "Personal Shopping Service items are pieces we don't currently hold in stock but can source on your behalf. When you order one, we begin sourcing it for you — the product page shows an expected arrival window so you know roughly when to expect it. Personal Shopping Service items aren't subject to the same stock-reservation limits as on-hand items." },
    { id: 'faq-8', category: 'Payment Options', question: 'What payment methods do you accept?', answer: 'We accept Credit Cards and Direct Bank Transfers through our official CTBC, BDO, and RCBC accounts. Simply select your preferred payment method at checkout, follow the payment instructions, and upload your proof of payment for verification.' },
    { id: 'faq-9', category: 'Payment Options', question: 'How will I know if my payment has been confirmed?', answer: 'Our team will verify your payment and confirm your order once the transaction has been successfully validated.' },
    { id: 'faq-10', category: 'Shipping & Delivery', question: 'What delivery options are available?', answer: 'We offer convenient delivery options to bring your luxury finds right to your doorstep! Grab Express – same-day delivery within serviceable areas. LBC – nationwide delivery across the Philippines. DHL – international shipping. Shipping fees and estimated delivery times are provided at checkout.' },
    { id: 'faq-11', category: 'Shipping & Delivery', question: 'Do you ship internationally?', answer: "Yes! We offer international shipping through DHL, subject to destination availability and shipping requirements. Please note that customs duties, taxes, and additional import charges may apply depending on your country's regulations." },
    { id: 'faq-12', category: 'Shipping & Delivery', question: 'When will my order be shipped?', answer: 'Orders are prepared for shipment once full payment, including applicable shipping fees, has been verified. Our team will coordinate your shipment based on courier availability and scheduled pickups.' },
    { id: 'faq-13', category: 'Shipping & Delivery', question: 'Will I receive a tracking number?', answer: 'Yes! Once your package has been shipped and tracking information becomes available, our team will provide the details so you can monitor your delivery.' },
    { id: 'faq-14', category: 'Product Condition & Authentication', question: 'How do I know the condition of an item?', answer: "We aim to provide accurate product descriptions and photos showing the item's condition, including visible signs of wear, when applicable. As most of our pieces are pre-loved, minor imperfections may be present." },
    { id: 'faq-15', category: 'Product Condition & Authentication', question: 'Do you provide a Certificate of Authenticity (COA)?', answer: 'Authentication documentation is provided where applicable. Please refer to the product listing or contact our team to confirm the available documentation for your chosen item.' },
    { id: 'faq-16', category: 'Sell Your Luxury Items', question: 'Does Holy Grail buy pre-loved luxury items?', answer: 'Yes! We also purchase selected authentic luxury bags, wallets, apparel, and accessories. Simply send us clear photos and details of your item through our official Facebook page or WhatsApp for an initial assessment.' },
    { id: 'faq-17', category: 'Sell Your Luxury Items', question: 'How does the buyout process work?', answer: "Our process is simple: send clear photos and details of your luxury item, then wait for our initial assessment and price offer, usually provided the following day. If you agree with our offer, we schedule a physical inspection and authentication, and confirm the final offer afterward. Final offers may change depending on the item's actual condition and authentication results." },
    { id: 'faq-18', category: 'Sell Your Luxury Items', question: 'Is there an authentication fee when selling my item?', answer: 'An ₱1,800 Entrupy authentication fee applies only if your item is found to be not authentic. If your item is confirmed authentic, Holy Grail will shoulder the authentication fee.' },
    { id: 'faq-19', category: 'Pickup & Customer Support', question: 'Can I personally pick up my purchased item?', answer: 'Yes! Personal pickup is available by arrangement. Please coordinate with our team in advance. For now, all pickups are accommodated at the building lobby.' },
    { id: 'faq-20', category: 'Pickup & Customer Support', question: 'Where is Holy Grail located?', answer: "We're located at Lee Gardens North Tower, Shaw Boulevard corner Lee Street, Addition Hills, Mandaluyong City, Philippines. Please contact our team before visiting so we can assist you accordingly." },
    { id: 'faq-21', category: 'Pickup & Customer Support', question: 'How can I contact Holy Grail?', answer: 'You may reach us through our official Facebook page or website messaging channels for product inquiries, order assistance, shipping updates, and other concerns. Our regular office hours are Monday to Friday, 9:00 AM – 6:00 PM (Philippine Time).' },
  ],
};

/** Hard cap on the number of custom hero slides an admin can add, so the
 *  site_config payload (fetched on every page load) can't grow unbounded. */
export const MAX_HERO_SLIDES = 6;

/** Hard cap on the number of testimonial cards an admin can add. */
export const MAX_TESTIMONIALS = 8;

/** Hard cap on the number of video cards an admin can add. */
export const MAX_VIDEOS = 8;

/** Hard cap on the number of career openings an admin can list. */
export const MAX_CAREERS = 8;

/** Hard cap on the number of FAQ entries — generous for a real FAQ document
 *  (the reference one has 21), just a sanity ceiling against a malformed
 *  upload producing hundreds of bogus entries. */
export const MAX_FAQS = 80;

/** Textured overlay used behind dark (espresso) sections when
 *  `themeTextureEnabled` is on. */
export const THEME_TEXTURE_URL = '/assets/green-texture.jpg';

export function getThemePreset(id: string): ThemePreset {
  return THEME_PRESETS.find((p) => p.id === id) ?? THEME_PRESETS[0];
}

export function getFontOption(id: string): FontOption {
  return FONT_OPTIONS.find((f) => f.id === id) ?? FONT_OPTIONS[0];
}

export function mergeSiteConfig(partial: Partial<SiteConfig> | null | undefined): SiteConfig {
  return { ...DEFAULT_SITE_CONFIG, ...(partial ?? {}) };
}

/** Converts "#RRGGBB" to a space-separated "R G B" triple for Tailwind's
 *  `rgb(var(--x) / <alpha-value>)` opacity-modifier color format. */
export function hexToRgbTriple(hex: string): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.substring(0, 2), 16);
  const g = parseInt(clean.substring(2, 4), 16);
  const b = parseInt(clean.substring(4, 6), 16);
  return `${r} ${g} ${b}`;
}
