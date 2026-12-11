// A list call returns an array, or a page ({ items }) when given options.
export const rows = (r) => (Array.isArray(r) ? r : r?.items ?? []);