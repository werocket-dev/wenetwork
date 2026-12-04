import { Button } from '@wordpress/components';
import { useEffect, useRef, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

async function copyText( text ) {
	if ( window.navigator.clipboard && window.isSecureContext ) {
		await window.navigator.clipboard.writeText( text );
		return;
	}

	// Admin servie en http (site de recette) : l'API Clipboard n'y est pas disponible.
	const textarea = document.createElement( 'textarea' );
	textarea.value = text;
	textarea.setAttribute( 'readonly', '' );
	textarea.style.position = 'fixed';
	textarea.style.opacity = '0';
	document.body.appendChild( textarea );
	textarea.select();
	document.execCommand( 'copy' );
	textarea.remove();
}

export default function ShortcodeOutput( { code } ) {
	const [ copied, setCopied ] = useState( false );
	const timer = useRef();

	useEffect( () => () => clearTimeout( timer.current ), [] );

	const copy = async () => {
		await copyText( code );
		setCopied( true );
		clearTimeout( timer.current );
		timer.current = setTimeout( () => setCopied( false ), 1500 );
	};

	return (
		<div className="wenetwork-output">
			<span className="wenetwork-output__label">
				{ __( 'Code à copier :', 'wenetwork-social' ) }
			</span>
			<div className="wenetwork-output__row">
				<code className="wenetwork-output__code">{ code }</code>
				<Button
					__next40pxDefaultSize
					variant="primary"
					onClick={ copy }
				>
					{ copied
						? __( 'Copié !', 'wenetwork-social' )
						: __( 'Copier le shortcode', 'wenetwork-social' ) }
				</Button>
			</div>
		</div>
	);
}
