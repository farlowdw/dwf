/**
 * rules.js — the one place that decides whether a page is printable: constants and pure functions, no
 * import, no React, no DOM. The print wrapper's entry (PrintEntry.jsx, drawn by
 * shared/plugins/print/theme/MDXContent) asks it on every page, the plugin's build-time check
 * (shared/plugins/print/index.js) matches the site's lists with it, and the lab's harness and proof can
 * read the same answers from it.
 *
 * THE RULES (the owner's decisions 2, 4 and 5)
 *   A doc of any docs instance prints unless its permalink is in forbiddenPrintDocPaths or its docs plugin
 *   id is in the plugin's excludeDocsPlugins option. A blog post prints unless it is in
 *   forbiddenPrintBlogPaths. A standalone page prints only when it is written in Markdown or MDX AND listed
 *   in allowedPrintPagePaths (a page written as a React component never passes through the wrapper).
 *   Unlisted pages print like any other: the engine marks them. Nothing else prints (tag pages, post
 *   lists, the home page). printEnabled: false turns every page off; a missing printEnabled counts as on.
 *   A list entry is one page's address, compared with the page's own permalink (never the address bar),
 *   with or without a trailing slash; no wildcards. A missing list is empty.
 *
 * HOW TO CHANGE IT
 *   A rule: isPrintable(), with a case in __tests__/rules.test.js. A new list: a key in LIST_OF_KIND, its
 *   default in readSettings(), and its check in shared/plugins/print/index.js (listProblems). The kinds'
 *   names are the engine's too (page.kind in SPEC 5.2).
 */

/** The kinds of page the wrapper can see: a doc, a blog post's own page, a standalone page. */
export const KIND = Object.freeze({ doc: 'doc', post: 'post', page: 'page' });

/** The customFields list that governs each kind (an exception list for docs and posts, a permission list for pages). */
export const LIST_OF_KIND = Object.freeze({
	doc: 'forbiddenPrintDocPaths',
	post: 'forbiddenPrintBlogPaths',
	page: 'allowedPrintPagePaths',
});

/** How a standalone page is written: Markdown or MDX, or a React component (the pages plugin's `type`). */
export const PAGE_TYPE = Object.freeze({ mdx: 'mdx', jsx: 'jsx' });

/** '/docs/intro/' and '/docs/intro' are one address; '/' stays '/'. */
export function normalisePath(path) {
	const trimmed = String(path).replace(/\/+$/, '');
	return trimmed === '' ? '/' : trimmed;
}

/** Whether a list names this permalink. */
export function listed(list, permalink) {
	const wanted = normalisePath(permalink);
	return (list ?? []).some((entry) => normalisePath(entry) === wanted);
}

/**
 * The settings the rules read, with every default filled in: printEnabled and the three lists from the
 * site's customFields, excludeDocsPlugins from the plugin's option. Values of the wrong type are the
 * plugin's to refuse (index.js > settingsProblems); here they are taken as they are.
 */
export function readSettings(customFields = {}, excludeDocsPlugins = []) {
	return {
		printEnabled: customFields.printEnabled !== false,
		forbiddenPrintDocPaths: customFields.forbiddenPrintDocPaths ?? [],
		forbiddenPrintBlogPaths: customFields.forbiddenPrintBlogPaths ?? [],
		allowedPrintPagePaths: customFields.allowedPrintPagePaths ?? [],
		excludeDocsPlugins,
	};
}

/**
 * Whether a page gets the icon and the edition.
 *   page      { kind, permalink, pluginId, unlisted, pageType }: pluginId is the docs instance's id,
 *             pageType a standalone page's PAGE_TYPE; unlisted does not change the answer (see THE RULES)
 *   settings  readSettings()'s shape (a missing key takes its default)
 */
export function isPrintable(page, settings = {}) {
	if (!page || settings.printEnabled === false) return false;
	switch (page.kind) {
		case KIND.doc:
			return !(settings.excludeDocsPlugins ?? []).includes(page.pluginId) && !listed(settings.forbiddenPrintDocPaths, page.permalink);
		case KIND.post:
			return !listed(settings.forbiddenPrintBlogPaths, page.permalink);
		case KIND.page:
			return page.pageType === PAGE_TYPE.mdx && listed(settings.allowedPrintPagePaths, page.permalink);
		default:
			return false;
	}
}
