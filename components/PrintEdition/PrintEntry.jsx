/**
 * PrintEntry.jsx — what the print wrapper (shared/plugins/print/theme/MDXContent) draws for one page: the
 * icon and the tone bridge when the page is printable (rules.js), nothing otherwise. It also reports the
 * printable page to the loader (loader.js > showPage, hidePage) in a layout effect, which runs before
 * Docusaurus's onRouteDidUpdate (loader.js says why that matters).
 *
 * THE PAGE IT IS GIVEN (SPEC 5.2's page object)
 *   kind ('doc', 'post' or 'page'), pluginId, metadata ({ permalink, title, unlisted }), frontMatter, and
 *   pageType ('mdx' or 'jsx') for a standalone page. The wrapper's entries read them from the content
 *   plugin's own data, never from the address bar.
 *
 * HOW TO CHANGE IT
 *   What a printable page carries: the returned fragment. The global data comes from the print plugin
 *   (shared/plugins/print/index.js > allContentLoaded), under its name: PLUGIN_NAME equals the plugin's
 *   (its test compares them).
 */

import React, { useLayoutEffect, useMemo } from 'react';
import { usePluginData } from '@docusaurus/useGlobalData';
import { isPrintable } from './rules.js';
import { hidePage, showPage } from './loader.js';
import PrintButton from './PrintButton.jsx';
import ToneBridge from './ToneBridge.jsx';

/** The print plugin's name (shared/plugins/print/index.js > PLUGIN_NAME): the key of its global data. */
const PLUGIN_NAME = 'print';

export default function PrintEntry({ kind, pluginId, metadata, frontMatter, pageType }) {
	const { settings, label, fetchEngine } = usePluginData(PLUGIN_NAME);
	const { permalink, title, unlisted } = metadata;
	const page = useMemo(
		() => ({ kind, permalink, title, pluginId, unlisted, frontMatter, pageType }),
		[kind, permalink, title, pluginId, unlisted, frontMatter, pageType],
	);
	const printable = isPrintable(page, settings);
	useLayoutEffect(() => {
		if (!printable) return undefined;
		showPage(page, fetchEngine);
		return () => hidePage(page);
	}, [page, printable, fetchEngine]);
	if (!printable) return null;
	return (
		<>
			<PrintButton label={label} />
			<ToneBridge />
		</>
	);
}
