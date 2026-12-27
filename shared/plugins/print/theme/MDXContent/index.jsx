/**
 * theme/MDXContent — the print plugin's wrapper of theme-classic's MDXContent, which renders the body of
 * every doc, blog post and Markdown or MDX standalone page. Before the content it draws the print entry of
 * the page (shared/components/PrintEdition/PrintEntry.jsx: the icon and the tone bridge when the page is
 * printable, nothing otherwise); the content itself is rendered exactly as it was.
 *
 * HOW IT KNOWS THE PAGE (never from the address bar)
 *   useRouteContext() names the content plugin of the route and its id. On a docs route the entry reads
 *   useDoc(); on a blog route useBlogPost() (PostEntry.jsx); on a pages route the metadata of the MDX module
 *   that MDXPage hands in as the only child (props.children.type.metadata). Each hook throws outside its
 *   provider, hence an entry per kind.
 *
 * WHERE THE ICON IS RENDERED
 *   A doc's icon, and a listed standalone page's, are in the server's HTML. A blog post's is drawn in the
 *   browser only, after hydration (useIsBrowser), because the RSS and Atom feeds copy a post's server HTML;
 *   its entry is a lazy chunk, so the blog's client code stays off every other page.
 *
 * HOW TO CHANGE IT
 *   A new kind of page: an entry in ENTRY_OF_PLUGIN and its rule in rules.js. It imports
 *   @theme-init/MDXContent, never @theme/ or @theme-original/, which would name this file itself. Only real
 *   theme components live in this folder (Docusaurus makes every file here an @theme/ alias): the entries'
 *   code is in components/PrintEdition. After an edit here, restart `npm start`.
 */

import React, { lazy, Suspense } from 'react';
import MDXContent from '@theme-init/MDXContent';
import useRouteContext from '@docusaurus/useRouteContext';
import useIsBrowser from '@docusaurus/useIsBrowser';
import { useDoc } from '@docusaurus/plugin-content-docs/client';
import { KIND } from '../../../../components/PrintEdition/rules.js';
import PrintEntry from '../../../../components/PrintEdition/PrintEntry.jsx';

const PostEntry = lazy(() => import(/* webpackChunkName: "print-post" */ '../../../../components/PrintEdition/PostEntry.jsx'));

function DocEntry({ pluginId }) {
	const { metadata, frontMatter } = useDoc();
	return <PrintEntry kind={KIND.doc} pluginId={pluginId} metadata={metadata} frontMatter={frontMatter} />;
}

function BlogEntry({ pluginId }) {
	const isBrowser = useIsBrowser();
	if (!isBrowser) return null;
	return (
		<Suspense fallback={null}>
			<PostEntry pluginId={pluginId} />
		</Suspense>
	);
}

function PageEntry({ pluginId, content }) {
	const metadata = React.isValidElement(content) ? content.type?.metadata : undefined;
	if (!metadata) return null;
	return <PrintEntry kind={KIND.page} pluginId={pluginId} metadata={metadata} frontMatter={metadata.frontMatter} pageType={metadata.type} />;
}

/** The entry for each content plugin whose routes render MDXContent. */
const ENTRY_OF_PLUGIN = {
	'docusaurus-plugin-content-docs': DocEntry,
	'docusaurus-plugin-content-blog': BlogEntry,
	'docusaurus-plugin-content-pages': PageEntry,
};

export default function MDXContentWrapper(props) {
	const { plugin } = useRouteContext();
	const Entry = ENTRY_OF_PLUGIN[plugin.name];
	return (
		<>
			{Entry && <Entry pluginId={plugin.id} content={props.children} />}
			<MDXContent {...props} />
		</>
	);
}
