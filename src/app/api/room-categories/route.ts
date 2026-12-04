import { handle, json } from '@/server/http';
import { getActiveCategories } from '@/server/hotel';

/** Public: bookable room categories. Cached at the edge so the free database isn't woken on every visit. */
export const GET = handle(async () => {
  const categories = await getActiveCategories();
  return json(categories, {
    headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' },
  });
});
