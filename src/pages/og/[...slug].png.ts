import type { APIRoute, GetStaticPaths } from 'astro';
import { getPosts, formatDate } from '../../lib/content';
import { ogImage } from '../../lib/og';
import { SITE } from '../../consts';

export const getStaticPaths: GetStaticPaths = async () => {
  const posts = await getPosts();
  return [
    { params: { slug: 'default' }, props: { title: SITE.description } },
    ...posts.map((post) => ({
      params: { slug: post.id },
      props: {
        title: post.data.title,
        kicker: `${post.data.kind === 'note' ? 'Note' : 'Deep dive'} · ${formatDate(post.data.date)}`,
      },
    })),
  ];
};

export const GET: APIRoute = async ({ props }) => {
  const { title, kicker } = props as { title: string; kicker?: string };
  const png = await ogImage({ title, kicker });
  return new Response(png, { headers: { 'Content-Type': 'image/png' } });
};
