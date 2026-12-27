/**
 * forms/audio.js: the paper form of a sound, written as a plain <audio> or drawn as one by a player (which
 * forms/video.js then passes over): a card with its title (its own, or its file's name), where to listen
 * to it and a QR code. The shape every paper form has is written out in forms/frame.js.
 *
 * WHERE IT CAME FROM (the prototype)
 *   print-poc-forms.js:640-669   the audio half of the media cards
 *   Word keys: cardAudio, cardAudioListen.
 *
 * HOW TO CHANGE IT
 *   The words: cardAudio and cardAudioListen in the site's words file; the card's look: .pe-video
 *   in the stylesheet (one card for every kind of media). To change when this form runs among the
 *   forms: `order`. A site switches it off with `forms: { audio: false }`.
 */

import { isOurs } from '../page.js';
import { anchorUrl, boxOf, codeFact, mediaCard, mediaOf, mediaTitle, standInCard } from './frame.js';

/** The sounds the players of the page's text have drawn. */
function playedSounds(ctx) {
	return Array.from(ctx.text.querySelectorAll(`${ctx.sel.embeds.player} audio`)).filter((sound) => !isOurs(sound) && !sound.closest('[data-pe-hide]'));
}

export default {
	id: 'audio',
	order: 90,

	find(ctx) {
		return [...mediaOf(ctx, 'audio'), ...playedSounds(ctx)];
	},

	apply(sound, ctx) {
		const card = mediaCard(ctx, { label: ctx.t('cardAudio'), title: mediaTitle(ctx, sound), key: 'cardAudioListen', target: anchorUrl(ctx, sound), icon: 'sound' });
		standInCard(ctx, boxOf(ctx, sound), card);
	},

	facts(sound, ctx) {
		const url = anchorUrl(ctx, sound);
		return { what: 'card', url, ...codeFact(ctx, url) };
	},
};
