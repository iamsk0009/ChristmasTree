export const SITE_CONFIG = {
  brandName: 'ChristmasTree',
  productName: 'Christmas Tree Creator',
  supportEmail: import.meta.env.VITE_SUPPORT_EMAIL || 'contact@equanimoustech.com',
  websiteUrl: 'https://www.equanimoustech.com/',
  instagramUrl: 'https://www.instagram.com/equanimous.tech',
  legal: {
    effectiveDate: import.meta.env.VITE_LEGAL_EFFECTIVE_DATE || 'December 7, 2026',
    requiresLegalReviewNotice:
      'Draft for review: This document is provided for operational transparency and requires formal legal review prior to commercial production publication.',
  },
  contact: {
    hasBackendEndpoint: false,
    responseWindow: 'Within 2–3 business days',
  },
};
