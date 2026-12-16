// Built-in service categories and brand suggestions. Shops can add their own from the app.

export interface CategoryOption { value: string; label: string }

export const BUILTIN_CATEGORIES: CategoryOption[] = [
  { value: 'mobile', label: 'Mobile Phone' },
  { value: 'macbook', label: 'MacBook & iMac' },
  { value: 'laptop', label: 'Windows Laptop' },
  { value: 'tablet', label: 'iPad / Tablet' },
  { value: 'airpods', label: 'AirPods / Earbuds' },
  { value: 'watch', label: 'Apple Watch / Smart Watch' },
  { value: 'software', label: 'Software & Recovery' },
  { value: 'accessories', label: 'Accessories' },
  { value: 'electronics', label: 'Other Electronics' },
];

export const BUILTIN_BRANDS = [
  'Apple', 'Samsung', 'OnePlus', 'Xiaomi', 'Redmi', 'POCO', 'Vivo', 'iQOO', 'Oppo', 'Realme',
  'Motorola', 'Google Pixel', 'Nothing', 'Nokia', 'Infinix', 'Tecno', 'Lava', 'Honor', 'Huawei',
  'Dell', 'HP', 'Lenovo', 'Asus', 'Acer', 'MSI', 'Microsoft', 'Sony', 'JBL', 'boAt', 'Noise',
  'Fire-Boltt', 'Amazfit', 'Garmin', 'Bose', 'Marshall',
];

export interface Catalog {
  brands: string[];
  categories: CategoryOption[];
}

export const EMPTY_CATALOG: Catalog = { brands: [], categories: [] };

export const slugify = (label: string) =>
  label.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'other';

/** Readable label for any category value, including old or custom ones. */
export const labelFor = (value: string, options: CategoryOption[]) =>
  options.find((o) => o.value === value)?.label ||
  value.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
