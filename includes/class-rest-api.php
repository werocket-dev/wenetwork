<?php

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * API REST de l'admin React Instagram (namespace wenetwork/v1), réservée aux administrateurs.
 *
 * GET  /instagram/status       état de la connexion
 * POST /instagram/sync         synchronisation immédiate
 * POST /instagram/disconnect   déconnexion et purge du cache
 * POST /instagram/preview      HTML du shortcode, pour l'aperçu en direct
 *
 * La connexion elle-même n'est pas ici : c'est une redirection vers Meta, gérée par
 * WeNetwork_Social_OAuth_Router via admin-post.php. L'onglet LinkedIn garde son admin PHP.
 */
class WeNetwork_Social_Rest_Api {

	const NAMESPACE_V1 = 'wenetwork/v1';

	private static $instance = null;

	public static function instance() {
		if ( null === self::$instance ) {
			self::$instance = new self();
		}

		return self::$instance;
	}

	private function __construct() {
		add_action( 'rest_api_init', array( $this, 'register_routes' ) );
	}

	public function register_routes() {
		$admin_only = array( $this, 'can_manage' );

		register_rest_route(
			self::NAMESPACE_V1,
			'/instagram/status',
			array(
				'methods'             => WP_REST_Server::READABLE,
				'callback'            => array( $this, 'get_status' ),
				'permission_callback' => $admin_only,
			)
		);

		register_rest_route(
			self::NAMESPACE_V1,
			'/instagram/sync',
			array(
				'methods'             => WP_REST_Server::CREATABLE,
				'callback'            => array( $this, 'sync' ),
				'permission_callback' => $admin_only,
			)
		);

		register_rest_route(
			self::NAMESPACE_V1,
			'/instagram/disconnect',
			array(
				'methods'             => WP_REST_Server::CREATABLE,
				'callback'            => array( $this, 'disconnect' ),
				'permission_callback' => $admin_only,
			)
		);

		register_rest_route(
			self::NAMESPACE_V1,
			'/instagram/preview',
			array(
				'methods'             => WP_REST_Server::CREATABLE,
				'callback'            => array( $this, 'preview' ),
				'permission_callback' => $admin_only,
				'args'                => array(
					'shortcode' => array(
						'type'     => 'string',
						'enum'     => array( 'feed', 'follow' ),
						'required' => true,
					),
					'atts'      => array(
						'type'    => 'object',
						'default' => array(),
					),
				),
			)
		);
	}

	public function can_manage() {
		return current_user_can( 'manage_options' );
	}

	/* ---------------------------------------------------------------- */
	/* Endpoints                                                         */
	/* ---------------------------------------------------------------- */

	public function get_status() {
		return rest_ensure_response( self::instagram_status() );
	}

	public function sync() {
		$result = WeNetwork_Social_Cron_Sync::instance()->fetch_instagram_media();

		if ( is_wp_error( $result ) ) {
			// L'état à jour accompagne l'erreur (ex. passage en « à reconnecter »).
			return new WP_Error(
				$result->get_error_code(),
				$result->get_error_message(),
				array(
					'status'         => 400,
					'network_status' => self::instagram_status(),
				)
			);
		}

		return rest_ensure_response( array( 'status' => self::instagram_status() ) );
	}

	public function disconnect() {
		WeNetwork_Social_OAuth_Router::disconnect_instagram();

		return rest_ensure_response( array( 'status' => self::instagram_status() ) );
	}

	/**
	 * Rend le shortcode exactement comme sur le site : l'aperçu de l'admin utilise le même code
	 * PHP que le front, il n'y a pas de deuxième version du rendu côté React.
	 */
	public function preview( WP_REST_Request $request ) {
		$atts = array();

		foreach ( (array) $request['atts'] as $key => $value ) {
			if ( is_scalar( $value ) ) {
				$atts[ sanitize_key( $key ) ] = (string) $value;
			}
		}

		$atts['network'] = 'instagram';

		$shortcode = WeNetwork_Social_Shortcode::instance();
		$html      = 'follow' === $request['shortcode'] ? $shortcode->render_follow_button( $atts ) : $shortcode->render_feed( $atts );

		return rest_ensure_response( array( 'html' => $html ) );
	}

	/* ---------------------------------------------------------------- */
	/* État (aussi injecté au chargement de la page admin)               */
	/* ---------------------------------------------------------------- */

	public static function instagram_status() {
		$connected       = WeNetwork_Social_Token_Store::is_connected( 'instagram' );
		$needs_reconnect = (bool) get_option( 'wenetwork_social_instagram_needs_reconnect' );
		$media           = get_transient( 'wenetwork_social_media_instagram' );
		$profile         = get_transient( 'wenetwork_social_profile_instagram' );
		$last_sync       = (int) get_option( WeNetwork_Social_Cron_Sync::LAST_SYNC_OPTION_PREFIX . 'instagram', 0 );

		return array(
			'configured'      => defined( 'WENETWORK_META_APP_ID' ) && defined( 'WENETWORK_META_APP_SECRET' ),
			'connected'       => $connected,
			'needs_reconnect' => $needs_reconnect,
			'ready'           => $connected && ! $needs_reconnect,
			'account'         => $connected ? self::instagram_account() : null,
			'followers_count' => is_array( $profile ) ? (int) ( $profile['followers_count'] ?? 0 ) : null,
			'post_count'      => is_array( $media ) ? count( $media ) : 0,
			'last_sync'       => $last_sync ? $last_sync : null,
			'connect_url'     => admin_url( 'admin-post.php?action=wenetwork_ig_connect' ),
		);
	}

	/**
	 * @return array{username:string,id:string}|null
	 */
	private static function instagram_account() {
		$data     = WeNetwork_Social_Token_Store::get( 'instagram' );
		$profile  = get_transient( 'wenetwork_social_profile_instagram' );
		$username = $data['username'] ?? ( is_array( $profile ) ? ( $profile['username'] ?? '' ) : '' );

		if ( '' === $username ) {
			return null;
		}

		return array(
			'username' => $username,
			'id'       => (string) ( $data['ig_user_id'] ?? '' ),
		);
	}
}
