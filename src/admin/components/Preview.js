import { Button, Spinner } from '@wordpress/components';
import { useEffect, useRef, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { desktop, mobile, tablet } from '@wordpress/icons';

import { fetchPreview } from '../api';

const DEVICES = [
	{
		name: 'desktop',
		width: 1200,
		icon: desktop,
		label: __( 'Ordinateur', 'wenetwork-social' ),
	},
	{
		name: 'tablet',
		width: 768,
		icon: tablet,
		label: __( 'Tablette', 'wenetwork-social' ),
	},
	{
		name: 'mobile',
		width: 390,
		icon: mobile,
		label: __( 'Mobile', 'wenetwork-social' ),
	},
];

const DEBOUNCE_MS = 300;

/**
 * Document de l'iframe : le HTML du shortcode est isolé des styles de l'admin, et ses scripts
 * (carrousel, lightbox, vidéos au survol) s'exécutent comme sur le site.
 *
 * @param {string} html
 */
function frameDocument( html ) {
	return `<!DOCTYPE html>
<html lang="${ document.documentElement.lang || 'fr' }">
<head>
<meta charset="utf-8">
<base target="_blank">
<style>
html, body { margin: 0; }
body { padding: 16px; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #1e1e1e; background: #fff; }
img, video { max-width: 100%; }
</style>
</head>
<body>${ html }</body>
</html>`;
}

/**
 * Largeur disponible pour l'aperçu, suivie au redimensionnement.
 *
 * @param {Object} ref Ref React de l'élément mesuré.
 */
function useWidth( ref ) {
	const [ width, setWidth ] = useState( 0 );

	useEffect( () => {
		const observer = new window.ResizeObserver( ( [ entry ] ) =>
			setWidth( entry.contentRect.width )
		);
		observer.observe( ref.current );

		return () => observer.disconnect();
	}, [ ref ] );

	return width;
}

/**
 * Aperçu en direct d'un shortcode, rendu par le même code PHP que sur le site.
 *
 * @param {Object}  props
 * @param {string}  props.shortcode  'feed' | 'follow'
 * @param {Object}  props.atts       Attributs du shortcode.
 * @param {?number} props.refreshKey Change après une synchro : l'aperçu est recalculé.
 * @param {boolean} props.devices    Affiche le choix ordinateur / tablette / mobile.
 */
export default function Preview( {
	shortcode,
	atts,
	refreshKey,
	devices = true,
} ) {
	const [ html, setHtml ] = useState( null );
	const [ error, setError ] = useState( '' );
	const [ loading, setLoading ] = useState( true );
	const [ device, setDevice ] = useState( 'desktop' );
	const [ frameHeight, setFrameHeight ] = useState( 0 );

	const containerRef = useRef();
	const frameObserver = useRef();
	const lastRequest = useRef( 0 );
	const containerWidth = useWidth( containerRef );

	const attsKey = JSON.stringify( atts );

	useEffect( () => {
		const requestId = ++lastRequest.current;
		setLoading( true );

		const timer = setTimeout( () => {
			fetchPreview( shortcode, JSON.parse( attsKey ) )
				.then( ( response ) => {
					if ( requestId === lastRequest.current ) {
						setHtml( response.html );
						setError( '' );
					}
				} )
				.catch( ( e ) => {
					if ( requestId === lastRequest.current ) {
						setError( e?.message ?? '' );
					}
				} )
				.finally( () => {
					if ( requestId === lastRequest.current ) {
						setLoading( false );
					}
				} );
		}, DEBOUNCE_MS );

		return () => clearTimeout( timer );
	}, [ shortcode, attsKey, refreshKey ] );

	useEffect( () => () => frameObserver.current?.disconnect(), [] );

	// La hauteur de l'iframe suit son contenu (images chargées, carrousel, texte déplié...).
	const onFrameLoad = ( event ) => {
		const body = event.target.contentDocument?.body;

		frameObserver.current?.disconnect();

		if ( ! body ) {
			return;
		}

		frameObserver.current = new window.ResizeObserver( () =>
			setFrameHeight( Math.ceil( body.getBoundingClientRect().height ) )
		);
		frameObserver.current.observe( body );
	};

	// Le site est rendu à la largeur de l'appareil choisi, puis réduit pour tenir dans la colonne :
	// les colonnes et les points de rupture du flux sont ceux que verra réellement le visiteur.
	const deviceWidth = devices
		? DEVICES.find( ( d ) => d.name === device ).width
		: containerWidth;
	const scale =
		containerWidth && deviceWidth
			? Math.min( 1, containerWidth / deviceWidth )
			: 1;
	const frameWidth = devices ? deviceWidth : containerWidth;

	return (
		<div className="wenetwork-preview">
			<div className="wenetwork-preview__toolbar">
				<span className="wenetwork-preview__title">
					{ __( 'Aperçu', 'wenetwork-social' ) }
					{ loading && <Spinner /> }
				</span>
				{ devices && (
					<div className="wenetwork-preview__devices">
						{ DEVICES.map( ( d ) => (
							<Button
								key={ d.name }
								icon={ d.icon }
								label={ d.label }
								size="compact"
								isPressed={ device === d.name }
								onClick={ () => setDevice( d.name ) }
							/>
						) ) }
					</div>
				) }
			</div>

			<div
				ref={ containerRef }
				className={ `wenetwork-preview__stage${ loading ? ' is-loading' : '' }` }
				style={ {
					height: html ? Math.max( 60, frameHeight * scale ) : 160,
				} }
			>
				{ error && <p className="wenetwork-text-error">{ error }</p> }
				{ null !== html && containerWidth > 0 && (
					<iframe
						title={ __( 'Aperçu', 'wenetwork-social' ) }
						srcDoc={ frameDocument( html ) }
						onLoad={ onFrameLoad }
						style={ {
							width: frameWidth,
							height: Math.max( 60, frameHeight ),
							transform: `scale(${ scale })`,
						} }
					/>
				) }
			</div>
		</div>
	);
}
