/**
 * @type {import("@/helpers/types").Plan[]}
 */
export const plans = [
  {
    name: "Free",
    slug: "free",
    price: 0,
    currency: "USD",
    discount: 0,
    period: 1,
    periodType: "month",
    description:
      "Explore Infinitely Studio and build websites with essential design tools.",

    projects: 20, // Free
    features: {
      tailwind_css: "unlimited",
      blocks: ["Basic", "Layout"],
      styling: 'unlimited',
      motions: 3,
      interactions: 5,
      pages: 5,
      symbols: 5,
      templates: 5,
      rest_api_models: 3,
      fonts: 3,
      javascript_header_libraries: 3,
      javascript_footer_libraries: 3,
      css_header_libraries: 3,
      animations: "unlimited",
      ai: 5,
      themes: 3,
      wordpress_queries: 3,
      wordpress_conditions: 3,
    },

    integrations: {
      wordpress: {
        enabled: true,
        times: 10,
      },
      dropbox: {
        enabled: true,
        times: 50,
      },
    },
    lemonSqueezyVariantId: null,
  },

  {
    name: "Go",
    slug: "go",
    price: 10,
    currency: "USD",
    discount: 0,
    period: 1,
    periodType: "month",
    description:
      "Build advanced websites with expanded design tools and integrations.",
    popular: true,

    projects: 50, // Pro
    features: {
      tailwind_css: "unlimited",
      blocks: ["Basic", "Layout", "fancy"],
      styling: "unlimited",
      motions: "unlimited",
      interactions: "unlimited",
      pages: 15,
      symbols: 100,
      templates: 100,
      rest_api_models: 20,
      fonts: 20,
      javascript_header_libraries: 20,
      javascript_footer_libraries: 20,
      css_header_libraries: 20,
      animations: "unlimited",
      ai: 100,
      themes: 20,
      wordpress_queries: 20,
      wordpress_conditions: 20,
    },

    integrations: {
      wordpress: {
        enabled: true,
        times: 30,
      },
      dropbox: {
        enabled: true,
        times: 100,
      },
    },
    lemonSqueezyVariantId: "2265565",
  },

  {
    name: "Business",
    slug: "business",
    price: 20,
    currency: "USD",
    discount: 0,
    period: 1,
    periodType: "month",
    description:
      "Get higher limits for demanding website projects and professional workflows.",

    projects: "unlimited", // Business
    features: {
      tailwind_css: "unlimited",
      blocks: ["Basic", "Layout", "fancy", "logic"],
      styling: "unlimited",
      motions: "unlimited",
      interactions: "unlimited",
      pages: "unlimited",
      symbols: "unlimited",
      templates: "unlimited",
      rest_api_models: "unlimited",
      fonts: "unlimited",
      javascript_header_libraries: "unlimited",
      javascript_footer_libraries: "unlimited",
      css_header_libraries: "unlimited",
      animations: "unlimited",
      ai: 500,
      themes: "unlimited",
      wordpress_queries: "unlimited",
      wordpress_conditions: "unlimited",
    },

    integrations: {
      wordpress: {
        enabled: true,
        times: "unlimited",
      },
      dropbox: {
        enabled: true,
        times: "unlimited",
      },
    },
    lemonSqueezyVariantId: "2265566",
  },
];
