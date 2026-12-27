/**
 * PostEntry.jsx — the print wrapper's entry on a blog route: the icon on a blog post's own page, nothing on a
 * list of posts (each excerpt there renders MDXContent too; useBlogPost's isBlogPostPage tells them apart).
 *
 * WHY A LAZY CHUNK OF ITS OWN ("print-post")
 *   A post's icon is drawn in the browser only: the RSS and Atom feeds copy a post's server HTML. So the
 *   wrapper loads this file after hydration, on blog routes alone, and the blog plugin's client code that
 *   useBlogPost comes with stays off docs and standalone pages.
 *
 * HOW TO CHANGE IT  What a post hands on: the props given to PrintEntry (PrintEntry.jsx lists them).
 */

import React from 'react';
import { useBlogPost } from '@docusaurus/plugin-content-blog/client';
import { KIND } from './rules.js';
import PrintEntry from './PrintEntry.jsx';

export default function PostEntry({ pluginId }) {
	const { metadata, frontMatter, isBlogPostPage } = useBlogPost();
	if (!isBlogPostPage) return null;
	return <PrintEntry kind={KIND.post} pluginId={pluginId} metadata={metadata} frontMatter={frontMatter} />;
}
