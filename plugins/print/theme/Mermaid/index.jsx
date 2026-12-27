/**
 * theme/Mermaid/index.jsx — the print plugin's Mermaid follower. It draws a diagram as the theme's own Mermaid
 * component does (the theme's hook, its box with the theme's class names, the theme's error message), with one
 * difference: while the print edition is on, a change of colour mode does not draw the diagram again. And on a
 * printable page, when the browser is idle, it draws a second copy of the diagram in the colour mode the page is
 * NOT in, hidden, right after the diagram's own box:
 *
 *     <div class="pe-mermaid-twin" data-pe-tone="light|dark" aria-hidden="true" hidden><svg …></div>
 *
 * Its SVG has ids of its own. That markup is the contract with the paper form (shared/lib/print/forms/
 * mermaid.js): a print in the other tone shows the twin and takes the original off paper.
 *
 * WHY THE DRAWING IS HELD WHILE THE EDITION IS ON
 *   The edition switches the site's colour mode on entering and back on leaving (ToneBridge.jsx). The theme's own
 *   component draws every diagram again on each switch, and Mermaid never draws a diagram the same way twice
 *   (counters in its ids, the hand-drawn look's random strokes, text measured again): the page came back
 *   different after every print, and the boxes changed under the count while it measured. So the box keeps the
 *   drawing it had (mermaidHold.js) and the paper shows the twin. After the edition, a mode another tab chose
 *   meanwhile is followed at idle.
 *
 * WHEN THE TWIN IS DRAWN
 *   Nothing before idle, nothing on a page that does not print (ToneBridge.jsx > whenPrintable), nothing on a
 *   page with no diagram (this component is never rendered there; the drawing code is a lazy chunk,
 *   components/PrintEdition/mermaidTwin.js). It draws again, at idle, when the reader's mode changes or the
 *   diagram's text does, and after every print (onRestore: a mode another tab chose meanwhile), but never
 *   while the edition is on (<html data-pe>): the twin a print uses stays as it is. A page change unmounts
 *   it with the diagram: a drawing that arrives later is dropped.
 *
 * WHY THESE IMPORTS
 *   The theme's own pieces by their package paths: its hook useMermaidRenderResult() takes the config the box
 *   is drawn with (the theme's own component cannot be given one), and its CSS module gives the box the same
 *   class as the theme's. From a plugin's theme folder @theme-init/Mermaid is theme-classic's empty stub, and
 *   @theme-original/Mermaid is this file. The plugin must therefore stay the
 *   last entry of plugins (index.js > orderProblem says so at build time). DiagramBoundary does what
 *   @docusaurus/ErrorBoundary does for the theme's component, a name the hub's import list does not hold.
 *
 * HOW TO CHANGE IT
 *   When the twin is drawn: the effect below (IDLE_TIMEOUT_MS is the longest wait for idle). How it draws and
 *   the ids: mermaidTwin.js. When the box keeps its drawing, and the commit ids the twin takes from it:
 *   mermaidHold.js. How the box is drawn: Diagram and Drawing below, which follow theme-mermaid's
 *   useMermaidConfig() and MermaidRenderResult (3.10.2). The twin's look on paper: the stylesheet
 *   (shared/css/print/_pictures.scss) and forms/mermaid.js.
 */

import React, { Component, useEffect, useMemo, useRef, useState } from 'react';
import { ErrorBoundaryErrorMessageFallback, useColorMode } from '@docusaurus/theme-common';
import { MermaidContainerClassName, useMermaidRenderResult, useMermaidThemeConfig } from '@docusaurus/theme-mermaid/client';
import { loadMermaid } from '@docusaurus/theme-mermaid/lib/client/loadMermaid.js';
import styles from '@docusaurus/theme-mermaid/lib/theme/Mermaid/styles.module.css';
import { createModeHold, editionOn, sameAutoIds } from '../../../../components/PrintEdition/mermaidHold.js';
import { onRestore, whenPrintable } from '../../../../components/PrintEdition/ToneBridge.jsx';

/** The longest the browser's idle wait may last before the twin is drawn anyway (ms), as the lab measured it. */
const IDLE_TIMEOUT_MS = 1500;

/** Where the browser has no idle wait (Safari): this long after it was asked for (ms). */
const FALLBACK_DELAY_MS = 600;

/** Runs fn when the browser is idle; returns the function that cancels the wait. */
function whenIdle(fn) {
	if (typeof window.requestIdleCallback === 'function') {
		const handle = window.requestIdleCallback(fn, { timeout: IDLE_TIMEOUT_MS });
		return () => window.cancelIdleCallback(handle);
	}
	const handle = window.setTimeout(fn, FALLBACK_DELAY_MS);
	return () => window.clearTimeout(handle);
}

/** The page's document, or null on the server. */
function pageDocument() {
	return typeof document === 'undefined' ? null : document;
}

/** The tone a twin needs now, or null while the edition is on: the other one than <html data-theme>. */
function toneWanted() {
	const html = document.documentElement;
	if (editionOn(document)) return null;
	return html.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
}

/** The theme's error boundary for a diagram Mermaid cannot draw: its message and a button to try again. */
class DiagramBoundary extends Component {
	constructor(props) {
		super(props);
		this.state = { error: null };
	}

	componentDidCatch(error) {
		this.setState({ error });
	}

	render() {
		const { error } = this.state;
		if (error) return <ErrorBoundaryErrorMessageFallback error={error} tryAgain={() => this.setState({ error: null })} />;
		return this.props.children ?? null;
	}
}

/**
 * One drawing in the theme's box (theme-mermaid's MermaidRenderResult): its SVG, and the drawing's own handlers
 * bound. `onDrawn` gets the SVG markup of each drawing, for the twin.
 */
function Drawing({ result, onDrawn }) {
	const box = useRef(null);
	useEffect(() => {
		result.bindFunctions?.(box.current);
		onDrawn(result.svg);
	}, [result, onDrawn]);
	return <div ref={box} className={`${MermaidContainerClassName} ${styles.container}`} dangerouslySetInnerHTML={{ __html: result.svg }} />;
}

/** The diagram drawn in colour mode `mode` with the theme's options: theme-mermaid's useMermaidConfig(), the mode handed in. */
function Diagram({ value, mode, onDrawn }) {
	const { theme, options } = useMermaidThemeConfig();
	const themeName = theme[mode];
	const config = useMemo(() => ({ startOnLoad: false, ...options, theme: themeName }), [themeName, options]);
	const result = useMermaidRenderResult({ text: value, config });
	return result === null ? null : <Drawing result={result} onDrawn={onDrawn} />;
}

export default function Mermaid(props) {
	const { value } = props;
	const { colorMode } = useColorMode();
	const { theme } = useMermaidThemeConfig();
	const [twin, setTwin] = useState(null);
	const [drawing, setDrawing] = useState(null);
	const [, followPage] = useState(0);
	const held = useRef(twin);
	held.current = twin;
	const hold = useRef(null);
	hold.current ??= createModeHold(colorMode);
	const drawnIn = hold.current.modeFor(colorMode, editionOn(pageDocument()));

	useEffect(() => {
		let live = true;
		let cancelIdle = () => {};
		const draw = () => {
			if (!live) return;
			if (hold.current.behind(colorMode, editionOn(document))) followPage((round) => round + 1);
			const tone = toneWanted();
			if (tone === null || (held.current && held.current.tone === tone && held.current.value === value)) return;
			import(/* webpackChunkName: "print-mermaid" */ '../../../../components/PrintEdition/mermaidTwin.js')
				.then((twinCode) => twinCode.drawTwin({ loadMermaid, text: value, themeName: theme[tone] }))
				.then(
					(svg) => {
						if (live && toneWanted() === tone) setTwin({ tone, value, svg });
					},
					() => {
						// A diagram Mermaid cannot draw has no twin: the paper form keeps the original.
					},
				);
		};
		const soon = () => {
			cancelIdle();
			cancelIdle = whenIdle(draw);
		};
		const stopWaiting = whenPrintable(soon);
		const stopFollowing = onRestore(soon);
		return () => {
			live = false;
			cancelIdle();
			stopWaiting();
			stopFollowing();
		};
	}, [value, colorMode, theme]);

	// The twin shows the commit ids Mermaid made up for the drawing on screen, not its own (mermaidHold.js).
	const twinSvg = useMemo(() => (twin ? sameAutoIds(twin.svg, drawing) : null), [twin, drawing]);

	return (
		<>
			<DiagramBoundary>
				<Diagram value={value} mode={drawnIn} onDrawn={setDrawing} />
			</DiagramBoundary>
			{twin && <div className="pe-mermaid-twin" data-pe-tone={twin.tone} aria-hidden="true" hidden dangerouslySetInnerHTML={{ __html: twinSvg }} />}
		</>
	);
}
