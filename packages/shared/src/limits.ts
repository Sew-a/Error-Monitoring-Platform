export const eventLimits = {
  release: 200,
  errorType: 200,
  errorMessage: 2000,
  errorStack: 16000,
  breadcrumbs: 30,
  breadcrumbMessage: 500,
  url: 2000,
  userAgent: 500,
  language: 35,
  batch: 20,
  beaconBytes: 60000,
} as const;
