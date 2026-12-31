import type { Hidden, Message, Page, PhotoLinks } from './social.ts';

/** What the Marketplace service accepts, as it writes them. */
export const CATEGORIES = ['Textbooks', 'Furniture', 'Electronics', 'Clothing', 'Bikes', 'Other'] as const;
export const CONDITIONS = ['New', 'Like new', 'Good', 'Fair'] as const;
export type Category = (typeof CATEGORIES)[number];
export type Condition = (typeof CONDITIONS)[number];

/** One item in the grid. It doesn't say who sells it. */
export type ListingItem = {
  listingId: number;
  title: string;
  price: number;
  category: Category;
  condition: Condition;
  /** Null once a sold item's photos were cleaned up. */
  thumbnail: string | null;
  postedAt: string;
  mine: boolean;
};

/** `hidden`: reported by three students. Only its seller still sees it. */
export type ListingStatus = 'available' | 'sold' | 'hidden';
export type MyListing = Omit<ListingItem, 'mine'> & { status: ListingStatus };

/** `alias`: null when Accounts can't be reached. */
export type Trader = { studentId: number; alias: string | null };

export type Listing = Omit<ListingItem, 'thumbnail'> & {
  description: string;
  photos: (PhotoLinks & { position: number })[];
  seller: Trader;
  status: ListingStatus;
  /** The student's own conversation with the seller about it. */
  conversationId: number | null;
};

/** What a conversation is about. `unavailable`: the buyer can't open it any more, and isn't told why. */
export type TalkItem = {
  listingId: number;
  title: string;
  price: number;
  status: ListingStatus | 'unavailable';
  thumbnail: string | null;
};
export type Talk = {
  conversationId: number;
  listing: TalkItem;
  other: Trader;
  selling: boolean;
  lastMessageAt: string;
  open: boolean;
};
export type TalkMessages = Page<Message> & Pick<Talk, 'listing' | 'other' | 'selling' | 'open'>;

/** What can be reported in Marketplace. Its messages have their own numbers, apart from Social's. */
export type MarketKind = 'listing' | 'marketMessage';
export type MarketReason = 'prohibited_item' | 'scam_or_fake' | 'offensive' | 'other';

export const STATUS_TEXT: Record<TalkItem['status'], string> = {
  available: 'For sale',
  sold: 'Sold',
  hidden: 'Hidden',
  unavailable: 'Not available',
};

/** For the parts shared with Social, which always have an alias. */
export const asAuthor = ({ studentId, alias }: Trader) => ({ studentId, alias: alias ?? 'Student' });

/** "$20", "$1,200", "$4.50" */
export function priceText(price: number) {
  const [dollars, cents] = price.toFixed(2).split('.');
  return `$${dollars.replace(/\B(?=(\d{3})+$)/g, ',')}${cents === '00' ? '' : `.${cents}`}`;
}

/** The price someone typed, or null. Some phones' number keys have a comma for the decimals. */
export function parsePrice(text: string): number | null {
  const typed = text.replace(/[$\s]/g, '');
  const plain = /^\d*,\d{1,2}$/.test(typed) ? typed.replace(',', '.') : typed.replace(/,(?=\d{3})/g, '');
  if (!/^(\d{1,6}(\.\d{0,2})?|\.\d{1,2})$/.test(plain)) return null;
  return Number(plain);
}

export type Filter = {
  words: string;
  category: Category | null;
  /** Only one: the service doesn't take several. */
  condition: Condition | null;
  lowest: number | null;
  highest: number | null;
};
export const NO_FILTER: Filter = { words: '', category: null, condition: null, lowest: null, highest: null };

export const isFiltered = (filter: Filter) => filterParts(filter).length > 0;

/** What narrows the list, in words. */
export function filterParts({ words, category, condition, lowest, highest }: Filter): string[] {
  const parts: string[] = [];
  if (words) parts.push(`“${words}”`);
  if (category) parts.push(category);
  if (condition) parts.push(condition);
  if (lowest !== null && highest !== null) parts.push(`${priceText(lowest)} to ${priceText(highest)}`);
  else if (lowest !== null) parts.push(`${priceText(lowest)} or more`);
  else if (highest !== null) parts.push(`Up to ${priceText(highest)}`);
  return parts;
}

/** Nothing in it means it's empty, not that a search failed. */
export const isOnlyCategory = (filter: Filter) => filter.category !== null && filterParts(filter).length === 1;

export function noMatchText(filter: Filter) {
  const { words, category } = filter;
  if (words) return `No items match “${words}”`;
  return isOnlyCategory(filter) ? `No items in ${category} yet` : 'No items match these filters';
}

/** The query for a page of items, with its `?`, or nothing. */
export function filterQuery({ words, category, condition, lowest, highest }: Filter, before?: string) {
  const query = Object.entries({ q: words, category, condition, minPrice: lowest, maxPrice: highest, before })
    .filter(([, value]) => value !== null && value !== undefined && value !== '')
    .map(([name, value]) => `${name}=${encodeURIComponent(value!)}`)
    .join('&');
  return query && `?${query}`;
}

/** What a student fills in to sell something. `price` is as typed. */
export type Details = {
  title: string;
  price: string;
  category: Category | null;
  condition: Condition | null;
  description: string;
};
export const NO_DETAILS: Details = { title: '', price: '', category: null, condition: null, description: '' };

/** What still keeps a listing from going up, or null. `photos` is how many it has. */
export function missingText({ title, price, category, condition }: Details, photos: number): string | null {
  if (photos === 0 || title.trim() === '' || price.trim() === '') return 'Add a photo, a title and a price to post.';
  if (parsePrice(price) === null) return 'Enter a price from $0 to $999,999.99.';
  if (!category && !condition) return 'Choose a category and a condition to post.';
  if (!category) return 'Choose a category to post.';
  return condition ? null : 'Choose a condition to post.';
}

export function detailsOf({ title, price, category, condition, description }: Listing): Details {
  return { title, price: priceText(price), category, condition, description };
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const count = (value: number, unit: string) => `${value} ${unit}${value === 1 ? '' : 's'} ago`;

const dayName = (date: Date, now: number) =>
  date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(date.getFullYear() !== new Date(now).getFullYear() && { year: 'numeric' }),
  });

/** "2 hours ago", then the date after a week. */
export function postedAgo(at: string, now: number) {
  const then = Date.parse(at);
  const age = now - then;
  if (age < MINUTE) return 'just now';
  if (age < HOUR) return count(Math.floor(age / MINUTE), 'minute');
  if (age < DAY) return count(Math.floor(age / HOUR), 'hour');
  if (age < 7 * DAY) return count(Math.floor(age / DAY), 'day');
  return dayName(new Date(then), now);
}

/** For the seller: "Posted today", "Posted yesterday", "Posted Dec 3". */
export function postedDay(at: string, now: number) {
  const date = new Date(at);
  const midnight = (time: number) => new Date(time).setHours(0, 0, 0, 0);
  // Rounded, because a day is 23 or 25 hours long when the clocks change.
  const days = Math.round((midnight(now) - midnight(date.getTime())) / DAY);
  return `Posted ${days <= 0 ? 'today' : days === 1 ? 'yesterday' : dayName(date, now)}`;
}

/** Adds a page to the grid. An item can come twice if the list was loaded again in between. */
export function addItems(items: ListingItem[], page: ListingItem[]) {
  const known = new Set(items.map(({ listingId }) => listingId));
  return [...items, ...page.filter(({ listingId }) => !known.has(listingId))];
}

/** Reported, removed, or sold by a student who is blocked. `sellerId` isn't known for every item. */
export const isListingHidden = (hidden: Hidden, listingId: number, sellerId?: number) =>
  hidden.items.has(`listing:${listingId}`) || (sellerId !== undefined && hidden.students.has(sellerId));

/** Why nothing more can be written, without saying what isn't known. */
export const closedText = (status: TalkItem['status']) =>
  status === 'sold'
    ? 'This item is sold, so you can’t send new messages.'
    : 'You can’t send messages in this conversation any more.';
