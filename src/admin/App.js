import { useEffect, useState } from '@wordpress/element';

import ConnectionCard from './components/ConnectionCard';
import FeedGenerator from './components/FeedGenerator';
import FollowGenerator from './components/FollowGenerator';

/**
 * Admin de l'onglet Instagram.
 *
 * @param {Object} props
 * @param {Object} props.initialStatus État injecté par le PHP au chargement de la page.
 */
export default function App( { initialStatus } ) {
	const [ status, setStatus ] = useState( initialStatus );

	// Retire le message de retour OAuth déjà affiché, pour qu'un rechargement ne le montre pas à nouveau.
	useEffect( () => {
		const url = new URL( window.location.href );

		if ( url.searchParams.has( 'wenetwork_notice' ) ) {
			url.searchParams.delete( 'wenetwork_notice' );
			window.history.replaceState( null, '', url );
		}
	}, [] );

	if ( ! status ) {
		return null;
	}

	return (
		<div className="wenetwork-app">
			<ConnectionCard status={ status } onChange={ setStatus } />
			{ status.ready && (
				<>
					<FeedGenerator refreshKey={ status.last_sync } />
					<FollowGenerator refreshKey={ status.last_sync } />
				</>
			) }
		</div>
	);
}
