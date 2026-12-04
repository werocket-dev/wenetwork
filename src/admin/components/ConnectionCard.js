import {
	Button,
	Card,
	CardBody,
	CardHeader,
	Flex,
	Modal,
	Notice,
} from '@wordpress/components';
import { useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

import { disconnectInstagram, syncInstagram } from '../api';

const locale = document.documentElement.lang || undefined;

const formatNumber = ( value ) =>
	new Intl.NumberFormat( locale ).format( value );

const formatDate = ( timestamp ) =>
	new Intl.DateTimeFormat( locale, {
		dateStyle: 'medium',
		timeStyle: 'short',
	} ).format( new Date( timestamp * 1000 ) );

function StatusBadge( { status } ) {
	let tone = 'off';
	let label = __( 'Non connecté', 'wenetwork-social' );

	if ( status.needs_reconnect ) {
		tone = 'error';
		label = __( 'Connexion expirée', 'wenetwork-social' );
	} else if ( status.ready ) {
		tone = 'success';
		label = __( 'Compte connecté', 'wenetwork-social' );
	}

	return <span className={ `wenetwork-badge is-${ tone }` }>{ label }</span>;
}

function AccountSummary( { status } ) {
	const { account } = status;

	if ( ! account ) {
		return null;
	}

	const details = [];

	if ( account.id ) {
		details.push(
			/* translators: %s: identifiant du compte */
			sprintf( __( 'ID : %s', 'wenetwork-social' ), account.id )
		);
	}
	if ( null !== status.followers_count ) {
		details.push(
			sprintf(
				/* translators: %s: nombre d'abonnés */
				__( '%s abonnés', 'wenetwork-social' ),
				formatNumber( status.followers_count )
			)
		);
	}
	if ( status.last_sync ) {
		details.push(
			sprintf(
				/* translators: 1: nombre de posts, 2: date */
				__(
					'%1$s posts en cache, synchronisés le %2$s',
					'wenetwork-social'
				),
				formatNumber( status.post_count ),
				formatDate( status.last_sync )
			)
		);
	}

	return (
		<div className="wenetwork-account">
			<strong className="wenetwork-account__name">
				@{ account.username }
			</strong>
			{ details.length > 0 && (
				<span className="wenetwork-account__meta">
					{ details.join( ' · ' ) }
				</span>
			) }
		</div>
	);
}

export default function ConnectionCard( { status, onChange } ) {
	const [ busy, setBusy ] = useState( '' );
	const [ notice, setNotice ] = useState( null );
	const [ confirmOpen, setConfirmOpen ] = useState( false );

	const run = async ( action, request, successMessage, errorMessage ) => {
		setBusy( action );
		setNotice( null );

		try {
			const response = await request();
			onChange( response.status );
			setNotice( { status: 'success', message: successMessage } );
		} catch ( error ) {
			if ( error?.data?.network_status ) {
				onChange( error.data.network_status );
			}
			setNotice( {
				status: 'error',
				message: `${ errorMessage } ${ error?.message ?? '' }`.trim(),
			} );
		} finally {
			setBusy( '' );
		}
	};

	const sync = () =>
		run(
			'sync',
			syncInstagram,
			__(
				'Synchronisation réussie, les posts ont été mis à jour.',
				'wenetwork-social'
			),
			__( 'La synchronisation a échoué.', 'wenetwork-social' )
		);

	const disconnect = () => {
		setConfirmOpen( false );
		run(
			'disconnect',
			disconnectInstagram,
			__( 'Compte Instagram déconnecté.', 'wenetwork-social' ),
			__( 'La déconnexion a échoué.', 'wenetwork-social' )
		);
	};

	const showConnect = ! status.connected || status.needs_reconnect;

	return (
		<Card className="wenetwork-card wenetwork-connection">
			<CardHeader>
				<h2 className="wenetwork-card__title">
					{ __( 'Compte Instagram', 'wenetwork-social' ) }
				</h2>
				<StatusBadge status={ status } />
			</CardHeader>
			<CardBody>
				{ notice && (
					<Notice
						status={ notice.status }
						onRemove={ () => setNotice( null ) }
					>
						{ notice.message }
					</Notice>
				) }

				{ ! status.configured && (
					<Notice status="warning" isDismissible={ false }>
						{ __(
							'WENETWORK_META_APP_ID / WENETWORK_META_APP_SECRET ne sont pas définis dans wp-config.php.',
							'wenetwork-social'
						) }
					</Notice>
				) }

				{ status.needs_reconnect && (
					<p className="wenetwork-text-error">
						{ __(
							'La connexion a expiré, merci de vous reconnecter.',
							'wenetwork-social'
						) }
					</p>
				) }

				{ ! status.connected && (
					<p className="wenetwork-muted">
						{ __(
							'Aucun compte connecté pour le moment.',
							'wenetwork-social'
						) }
					</p>
				) }

				{ status.connected && ! status.needs_reconnect && (
					<AccountSummary status={ status } />
				) }

				<Flex
					className="wenetwork-actions"
					justify="flex-start"
					gap={ 2 }
					wrap
				>
					{ showConnect && (
						<Button
							__next40pxDefaultSize
							variant="primary"
							className="wenetwork-connect-button"
							href={
								status.configured
									? status.connect_url
									: undefined
							}
							disabled={ ! status.configured }
						>
							{ sprintf(
								/* translators: %s: nom du réseau social */
								__( 'Se connecter à %s', 'wenetwork-social' ),
								'Instagram'
							) }
						</Button>
					) }

					{ status.ready && (
						<Button
							__next40pxDefaultSize
							variant="secondary"
							isBusy={ 'sync' === busy }
							disabled={ !! busy }
							onClick={ sync }
						>
							{ __(
								'Forcer la synchronisation',
								'wenetwork-social'
							) }
						</Button>
					) }

					{ status.connected && (
						<Button
							__next40pxDefaultSize
							variant="tertiary"
							isDestructive
							isBusy={ 'disconnect' === busy }
							disabled={ !! busy }
							onClick={ () => setConfirmOpen( true ) }
						>
							{ __( 'Déconnecter', 'wenetwork-social' ) }
						</Button>
					) }
				</Flex>
			</CardBody>

			{ confirmOpen && (
				<Modal
					title={ __(
						'Déconnecter Instagram ?',
						'wenetwork-social'
					) }
					onRequestClose={ () => setConfirmOpen( false ) }
					size="small"
				>
					<p>
						{ __(
							"Le jeton, les posts en cache et les images enregistrées seront supprimés. Les flux Instagram ne s'afficheront plus sur le site jusqu'à la prochaine connexion.",
							'wenetwork-social'
						) }
					</p>
					<Flex justify="flex-end" gap={ 2 }>
						<Button
							__next40pxDefaultSize
							variant="tertiary"
							onClick={ () => setConfirmOpen( false ) }
						>
							{ __( 'Annuler', 'wenetwork-social' ) }
						</Button>
						<Button
							__next40pxDefaultSize
							variant="primary"
							isDestructive
							onClick={ disconnect }
						>
							{ __( 'Déconnecter', 'wenetwork-social' ) }
						</Button>
					</Flex>
				</Modal>
			) }
		</Card>
	);
}
