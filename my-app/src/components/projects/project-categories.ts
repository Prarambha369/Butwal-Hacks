/** Map categories to accent colors for the filter pills */
export const CATEGORY_COLORS: Record<string, string> = {
  'Web App': 'bg-status-blue/20 text-status-blue border-status-blue/30',
  'Mobile App': 'bg-status-teal/20 text-status-teal border-status-teal/30',
  'AI/ML': 'bg-status-green/20 text-status-green border-status-green/30',
  'Data Science': 'bg-status-green/20 text-status-green border-status-green/30',
  'Blockchain': 'bg-status-orange/20 text-status-orange border-status-orange/30',
  'Hardware/IoT': 'bg-status-yellow/20 text-status-yellow border-status-yellow/30',
  'DevOps/Tools': 'bg-status-red/20 text-status-red border-status-red/30',
  'Game Dev': 'bg-status-blue/20 text-status-blue border-status-blue/30',
  'Open Source Tool': 'bg-status-teal/20 text-status-teal border-status-teal/30',
  'Other': 'bg-surface-hover text-muted-foreground border-border',
};

/** Project categories in display order (server-safe; no client code). */
export const PROJECT_CATEGORIES = Object.keys(CATEGORY_COLORS);
