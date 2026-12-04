import apiFetch from '@wordpress/api-fetch';

const BASE = '/wenetwork/v1/instagram';

const post = ( path, data = {} ) =>
	apiFetch( { path: BASE + path, method: 'POST', data } );

export const syncInstagram = () => post( '/sync' );

export const disconnectInstagram = () => post( '/disconnect' );

export const fetchPreview = ( shortcode, atts ) =>
	post( '/preview', { shortcode, atts } );
