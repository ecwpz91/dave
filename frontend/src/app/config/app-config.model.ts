/** Runtime UI config (loaded from /assets/config.json, merged with defaults). */

export interface NavLink {
  label: string;
  href: string;
  /** Opens the chat panel instead of navigating. */
  action?: 'openChat';
  children?: NavLink[];
}

export interface HeroQuickAction {
  label: string;
  /** Font Awesome class, e.g. "fa-comments" (prefix added in template). */
  icon: string;
  action?: 'openChat';
  href?: string;
}

export interface ServiceCard {
  title: string;
  description: string;
  icon: string;
  linkLabel: string;
  href: string;
}

export interface FaqItem {
  title: string;
  description: string;
  linkLabel: string;
  href: string;
}

export interface NewsItem {
  date: string;
  title: string;
  excerpt: string;
  href: string;
}

export interface FooterColumn {
  title: string;
  links?: { label: string; href: string }[];
  /** Renders default social icon row when true. */
  social?: boolean;
}

export interface PageContent {
  utilityLinks: { label: string; href: string }[];
  showSiteSearch: boolean;
  searchPlaceholder?: string;
  searchSubmitLabel?: string;
  navItems: NavLink[];
  hero: {
    title: string;
    loginPrompt?: string;
    loginLinkText?: string;
    loginHref?: string;
    quickActions: HeroQuickAction[];
  };
  popularServices: {
    title: string;
    subtitle: string;
    cards: ServiceCard[];
  };
  howDoI: {
    title: string;
    subtitle: string;
    items: FaqItem[];
  };
  showNewsSection: boolean;
  news: {
    title: string;
    items: NewsItem[];
    moreLabel?: string;
    moreHref?: string;
  };
  footer: {
    columns: FooterColumn[];
    tagline: string;
    copyrightYear?: number;
    copyrightName?: string;
    privacyLabel?: string;
    privacyHref?: string;
  };
}

/** Optional CSS variables applied to :root (see styles.scss for names). */
export type ThemeTokens = Record<string, string>;

export interface AppConfig {
  apiUrl: string;
  pageTitle: string;
  agencyName: string;
  agencyShortName: string;
  agencyTagline?: string;
  assistantName: string;
  assistantSubtitle?: string;
  chatPlaceholder: string;
  /** Path under site root or /assets/... (e.g. banner.png). */
  logoUrl: string;
  logoAlt: string;
  theme?: ThemeTokens;
  content: PageContent;
}
