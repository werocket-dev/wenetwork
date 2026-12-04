import { createRoot } from '@wordpress/element';

import App from './App';
import './style.scss';

const container = document.getElementById( 'wenetwork-social-admin' );

if ( container ) {
	createRoot( container ).render(
		<App initialStatus={ window.wenetworkSocialAdmin?.status } />
	);
}
