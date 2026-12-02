import type { AppConfig } from './app-config.model';

/** Full defaults merged with /assets/config.json so partial overrides work. */
export const DEFAULT_APP_CONFIG: AppConfig = {
  apiUrl: 'http://localhost:8081',
  pageTitle: 'Citizen Services Portal',
  agencyName: 'State Agency',
  agencyShortName: 'Our Agency',
  agencyTagline: 'Serving the public with clarity and care.',
  assistantName: 'Dave',
  assistantSubtitle: 'Digital assistant',
  chatPlaceholder: 'Ask a question about our services…',
  logoUrl: 'banner.png',
  logoAlt: 'Citizen services',
  theme: {
    '--dave-primary': '#1e3a8a',
    '--dave-primary-light': '#3b82f6',
    '--dave-primary-utility': '#1e40af',
    '--dave-accent': '#dc2626',
    '--dave-accent-hover': '#b91c1c',
    '--dave-hero-title': '#1e3a8a',
    '--dave-hero-bg-start': '#f8fafc',
    '--dave-hero-bg-end': '#e2e8f0',
    '--dave-text': '#374151',
    '--dave-text-muted': '#6b7280',
    '--dave-border': '#e2e8f0',
    '--dave-footer-bg': '#1f2937',
    '--dave-footer-text': '#9ca3af',
    '--dave-chat-fab-active-start': '#dc2626',
    '--dave-chat-fab-active-end': '#ef4444',
    '--dave-gradient-user-start': '#1e3a8a',
    '--dave-gradient-user-end': '#3b82f6'
  },
  content: {
    utilityLinks: [
      { label: 'Online Services', href: '#online-services' },
      { label: 'Locations', href: '#locations' },
      { label: 'Forms', href: '#forms' },
      { label: 'FAQs', href: '#how-do-i' },
      { label: 'My Account', href: '#my-account' }
    ],
    showSiteSearch: true,
    searchPlaceholder: 'Search this site',
    searchSubmitLabel: 'Submit',
    navItems: [
      {
        label: 'Services',
        href: '#services',
        children: [
          { label: 'Apply or register', href: '#apply' },
          { label: 'Fees and payments', href: '#fees' },
          { label: 'Appointments', href: '#appointments' }
        ]
      },
      {
        label: 'Records',
        href: '#records',
        children: [
          { label: 'Request a record', href: '#request-record' },
          { label: 'Status lookup', href: '#status' }
        ]
      },
      {
        label: 'Business',
        href: '#business',
        children: [
          { label: 'Licenses and permits', href: '#permits' },
          { label: 'Compliance', href: '#compliance' }
        ]
      },
      {
        label: 'Help',
        href: '#help',
        children: [
          { label: 'Contact us', href: '#contact' },
          { label: 'Accessibility', href: '#accessibility' },
          { label: 'Chat with Dave', href: '#chat', action: 'openChat' }
        ]
      }
    ],
    hero: {
      title: 'What can we help you find today?',
      loginPrompt: 'Already have an account?',
      loginLinkText: 'Log in to get started.',
      loginHref: '#login',
      quickActions: [
        { label: 'Pay a fee or fine', icon: 'fa-credit-card', href: '#pay' },
        { label: 'Schedule an appointment', icon: 'fa-calendar-alt', href: '#schedule' },
        { label: 'Submit a form', icon: 'fa-file-alt', href: '#forms' },
        { label: 'Office locations', icon: 'fa-map-marker-alt', href: '#locations' },
        { label: 'Track my request', icon: 'fa-search', href: '#track' },
        { label: 'Report an issue', icon: 'fa-exclamation-circle', href: '#report' },
        { label: 'Popular forms', icon: 'fa-download', href: '#popular-forms' },
        { label: 'Chat with Dave', icon: 'fa-comments', action: 'openChat' }
      ]
    },
    popularServices: {
      title: 'Popular services',
      subtitle:
        'Explore common tasks for residents, visitors, and businesses.',
      cards: [
        {
          title: 'Licenses & IDs',
          description: 'Applications, renewals, and replacements.',
          icon: 'fa-id-card',
          linkLabel: 'View services',
          href: '#licenses'
        },
        {
          title: 'Vehicles & title',
          description: 'Registration, plates, and related transactions.',
          icon: 'fa-car',
          linkLabel: 'Vehicle services',
          href: '#vehicles'
        },
        {
          title: 'Business',
          description: 'Permits, registrations, and business filings.',
          icon: 'fa-building',
          linkLabel: 'Business hub',
          href: '#business'
        },
        {
          title: 'Records',
          description: 'Official records, transcripts, and public data requests.',
          icon: 'fa-folder-open',
          linkLabel: 'Records',
          href: '#records'
        }
      ]
    },
    howDoI: {
      title: 'How do I…?',
      subtitle: 'Shortcuts to frequent questions. Customize these entries in config.json.',
      items: [
        {
          title: 'Make a payment?',
          description: 'Pay fees or fines online where available.',
          linkLabel: 'Payment options',
          href: '#pay'
        },
        {
          title: 'Find an office?',
          description: 'Locations, hours, and services by site.',
          linkLabel: 'Find a location',
          href: '#locations'
        },
        {
          title: 'Prepare for a visit?',
          description: 'Checklist of documents and appointment tips.',
          linkLabel: 'Visit checklist',
          href: '#visit'
        },
        {
          title: 'Request a record?',
          description: 'How to submit and track public records requests.',
          linkLabel: 'Request a record',
          href: '#records'
        },
        {
          title: 'Update my profile?',
          description: 'Change address, contact, or account preferences.',
          linkLabel: 'Update profile',
          href: '#profile'
        },
        {
          title: 'Appeal or dispute?',
          description: 'Steps to contest a decision or filing.',
          linkLabel: 'Appeals',
          href: '#appeals'
        },
        {
          title: 'Report fraud?',
          description: 'Where to send tips and what to include.',
          linkLabel: 'Report',
          href: '#fraud'
        },
        {
          title: 'Get language help?',
          description: 'Interpretation and translated materials.',
          linkLabel: 'Language access',
          href: '#language'
        }
      ]
    },
    showNewsSection: true,
    news: {
      title: 'News & updates',
      items: [
        {
          date: 'March 1, 2026',
          title: 'New online payment options',
          excerpt: 'Additional channels for fees and renewals are now available.',
          href: '#news-1'
        },
        {
          date: 'February 15, 2026',
          title: 'Holiday hours',
          excerpt: 'Adjusted hours for upcoming state holidays.',
          href: '#news-2'
        },
        {
          date: 'February 1, 2026',
          title: 'Accessibility improvements',
          excerpt: 'Updates to forms and assistive compatibility.',
          href: '#news-3'
        }
      ],
      moreLabel: 'More news',
      moreHref: '#news'
    },
    footer: {
      columns: [
        {
          title: 'About',
          links: [
            { label: 'Our mission', href: '#about' },
            { label: 'Careers', href: '#careers' },
            { label: 'Procurement', href: '#procurement' }
          ]
        },
        {
          title: 'Resources',
          links: [
            { label: 'Online services', href: '#online-services' },
            { label: 'Forms library', href: '#forms' },
            { label: 'Policies', href: '#policies' },
            { label: 'Fee schedule', href: '#fees' }
          ]
        },
        {
          title: 'Contact',
          links: [
            { label: 'Locations', href: '#locations' },
            { label: 'Contact us', href: '#contact' },
            { label: 'Media', href: '#media' }
          ]
        },
        {
          title: 'Stay connected',
          social: true
        }
      ],
      tagline: 'Accessible services · Clear information · Accountable government',
      copyrightName: 'State Agency',
      privacyLabel: 'Privacy policy',
      privacyHref: '#privacy'
    }
  }
};
