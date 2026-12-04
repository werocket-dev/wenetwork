/**
 * Valeurs par défaut des attributs, identiques à shortcode_atts() dans class-shortcode.php :
 * un attribut égal à sa valeur par défaut n'est pas écrit dans le shortcode généré.
 */
export const FEED_DEFAULTS = {
	filter: 'all',
	count: 6,
	columns: 3,
	ratio: 'square',
	gap: 12,
	radius: 8,
	border_width: 0,
	border_color: '#000000',
	shadow: 'none',
	show_stats: 'no',
	lightbox: 'yes',
	layout: 'grid',
	autoplay: 'no',
	autoplay_speed: 3,
	show_text: 'no',
};

export const FOLLOW_DEFAULTS = {
	style: 'gradient',
	color: '#E1306C',
};

/**
 * Attributs utiles du flux : on retire ceux qui ont leur valeur par défaut ou qui sont
 * sans effet avec les autres réglages (vitesse sans défilement auto, couleur sans bordure...).
 *
 * @param {Object} settings
 * @return {Object} Attributs à écrire, network en premier.
 */
export function feedAtts( settings ) {
	const atts = { network: 'instagram' };

	Object.keys( FEED_DEFAULTS ).forEach( ( key ) => {
		if ( String( settings[ key ] ) === String( FEED_DEFAULTS[ key ] ) ) {
			return;
		}
		if (
			'carousel' !== settings.layout &&
			( 'autoplay' === key || 'autoplay_speed' === key )
		) {
			return;
		}
		if ( 'yes' !== settings.autoplay && 'autoplay_speed' === key ) {
			return;
		}
		if ( 0 === Number( settings.border_width ) && 'border_color' === key ) {
			return;
		}
		atts[ key ] = settings[ key ];
	} );

	return atts;
}

/**
 * La couleur ne sert qu'au style « Couleur unie ».
 *
 * @param {Object} settings
 * @return {Object} Attributs à écrire.
 */
export function followAtts( settings ) {
	const atts = { network: 'instagram' };

	if ( 'solid' === settings.style ) {
		atts.style = 'solid';

		if (
			settings.color.toLowerCase() !== FOLLOW_DEFAULTS.color.toLowerCase()
		) {
			atts.color = settings.color;
		}
	}

	return atts;
}

/**
 * @param {string} name Nom du shortcode.
 * @param {Object} atts
 * @return {string} Ex. [wenetwork_social_feed network="instagram" count="9"]
 */
export function buildShortcode( name, atts ) {
	const parts = Object.entries( atts ).map(
		( [ key, value ] ) =>
			`${ key }="${ String( value ).replace( /"/g, '' ) }"`
	);

	return `[${ name } ${ parts.join( ' ' ) }]`;
}
