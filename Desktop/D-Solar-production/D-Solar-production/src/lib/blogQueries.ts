import { cache } from 'react';
import connectDB from '@/lib/mongodb';
import Blog from '@/models/Blog';

// Blog images are often stored inline as base64 data URLs (~660 KB each), while
// the rest of a post is ~17 KB. Pages never need the image bytes (they link data
// URLs to /blog-images/[id]), so the database returns just a "data:" marker,
// which getBlogImageSrc understands.
export const imageUrlWithoutData = {
  $cond: [
    { $eq: [{ $substrCP: [{ $ifNull: ['$imageUrl', ''] }, 0, 5] }, 'data:'] },
    'data:',
    '$imageUrl',
  ],
};

// Wrapped in React cache() so generateMetadata and the page share one query per request.
export const getBlogBySlug = cache(async (slug: string) => {
  await connectDB();
  const [blog] = await Blog.aggregate<Record<string, unknown>>([
    { $match: { slug } },
    { $limit: 1 },
    {
      $project: {
        title: 1,
        slug: 1,
        content: 1,
        shortDescription: 1,
        author: 1,
        category: 1,
        tags: 1,
        createdAt: 1,
        updatedAt: 1,
        imageUrl: imageUrlWithoutData,
      },
    },
  ]);
  return blog ?? null;
});
