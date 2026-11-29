import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import connectDB from '@/lib/mongodb';
import Blog from '@/models/Blog';
import type { PipelineStage } from 'mongoose';
import { getBlogImageSrc } from '@/lib/blogImage';
import { imageUrlWithoutData } from '@/lib/blogQueries';

// Enough for list previews (RecentBlogs shows ~120 characters).
const CONTENT_EXCERPT_LENGTH = 400;

// GET - Get all blog posts
export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const {searchParams} = new URL(request.url);
    const order = searchParams.get('order') === '1' ? 1 : -1;
    const limitParam = parseInt(searchParams.get('limit') || '', 10);
    const limit = Number.isFinite(limitParam) && limitParam > 0 ? Math.min(limitParam, 500) : 0;

    // This list feeds the admin table, the editor's link suggestions and the
    // homepage's RecentBlogs. None of them need full posts: base64 images
    // (~660 KB each, ~62 MB total) made this response too large to load. Return
    // a short content excerpt and link inline images via /blog-images/[id].
    // Full posts are still available from /api/admin/blogs/[id].
    const pipeline: PipelineStage[] = [{ $sort: { createdAt: order } }];
    if (limit) {
      pipeline.push({ $limit: limit });
    }
    pipeline.push({
      $project: {
        title: 1,
        slug: 1,
        shortDescription: 1,
        author: 1,
        category: 1,
        tags: 1,
        createdAt: 1,
        updatedAt: 1,
        content: { $substrCP: [{ $ifNull: ['$content', ''] }, 0, CONTENT_EXCERPT_LENGTH] },
        imageUrl: imageUrlWithoutData,
      },
    });

    const blogPosts = await Blog.aggregate<Record<string, unknown>>(pipeline);

    // Transform _id to id in the response
    const transformedPosts = blogPosts.map(post => {
      const id = String(post._id);
      const updatedAt = post.updatedAt ? new Date(post.updatedAt as string).toISOString() : undefined;
      return {
        id,
        title: post.title,
        slug: post.slug,
        content: post.content,
        shortDescription: post.shortDescription,
        imageUrl: getBlogImageSrc(id, String(post.imageUrl || '/default-blog-image.jpg'), updatedAt),
        author: post.author,
        category: post.category,
        tags: post.tags,
        createdAt: post.createdAt,
        updatedAt: post.updatedAt
      };
    });
    return NextResponse.json(transformedPosts);
    
  } catch (error) {
    console.error('Error fetching blog posts:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// POST - Create a new blog post
export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const data = await request.json();
    
    // Validate required fields
    if (!data.title || !data.content) {
      return NextResponse.json(
        { error: 'Title and content are required' },
        { status: 400 }
      );
    }
    
    // Generate slug if not provided
    if (!data.slug) {
      data.slug = data.title
        .toLowerCase()
        .replace(/[^\w\s]/gi, '')
        .replace(/\s+/g, '-');
    }
    
    // Check if slug already exists
    const existingPost = await Blog.findOne({ slug: data.slug });
    if (existingPost) {
      return NextResponse.json(
        { error: 'A post with this slug already exists' },
        { status: 400 }
      );
    }
    
    // Create new post
    const newPost = await Blog.create({
      title: data.title,
      slug: data.slug,
      content: data.content,
      shortDescription: data.shortDescription,
      imageUrl: data.imageUrl || '/default-blog-image.jpg',
      author: data.author,
      category: data.category,
      tags: data.tags
    });

    revalidatePath('/blogs');

    return NextResponse.json(newPost, { status: 201 });
  } catch (error) {
    console.error('Error creating blog post:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
} 