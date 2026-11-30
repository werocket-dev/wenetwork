<?php

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * Client LinkedIn (Community Management API, API REST versionnée).
 *
 * Lecture seule : liste des Pages administrées par l'utilisateur connecté, puis posts
 * publics de la Page choisie, avec leurs images/vidéos et compteurs (réactions, commentaires).
 *
 * Scopes : r_organization_social (lecture des posts) + rw_organization_admin (liste des Pages
 * administrées et infos de la Page). Surchargeable via WENETWORK_LINKEDIN_SCOPES dans wp-config.php
 * si l'app LinkedIn expose un autre jeu de scopes (onglet Auth du Developer Portal).
 *
 * Version d'API : LinkedIn retire chaque version mensuelle environ un an après sa sortie.
 * Surchargeable via WENETWORK_LINKEDIN_API_VERSION (format AAAAMM).
 */
class WeNetwork_Social_Api_Linkedin {

	const AUTHORIZE_URL = 'https://www.linkedin.com/oauth/v2/authorization';
	const TOKEN_URL     = 'https://www.linkedin.com/oauth/v2/accessToken';
	const REST_BASE_URL = 'https://api.linkedin.com/rest';

	const DEFAULT_SCOPES      = 'r_organization_social rw_organization_admin';
	const DEFAULT_API_VERSION = '202609';

	public static function redirect_uri() {
		return home_url( 'wenetwork-social/callback/linkedin/' );
	}

	public static function get_authorize_url( $state ) {
		$params = array(
			'response_type' => 'code',
			'client_id'     => WENETWORK_LINKEDIN_CLIENT_ID,
			'redirect_uri'  => self::redirect_uri(),
			'state'         => $state,
			'scope'         => defined( 'WENETWORK_LINKEDIN_SCOPES' ) ? WENETWORK_LINKEDIN_SCOPES : self::DEFAULT_SCOPES,
		);

		return self::AUTHORIZE_URL . '?' . http_build_query( $params, '', '&', PHP_QUERY_RFC3986 );
	}

	/* ---------------------------------------------------------------- */
	/* Tokens                                                            */
	/* ---------------------------------------------------------------- */

	/**
	 * @return array|WP_Error {access_token, expires_at, refresh_token?, refresh_expires_at?}
	 */
	public static function exchange_code_for_token( $code ) {
		return self::request_token(
			array(
				'grant_type'   => 'authorization_code',
				'code'         => $code,
				'redirect_uri' => self::redirect_uri(),
			)
		);
	}

	/**
	 * Les refresh tokens ne sont délivrés par LinkedIn qu'aux apps autorisées (accès standard
	 * accordé). Sans refresh token, l'utilisateur doit se reconnecter avant les 60 jours.
	 *
	 * @return array|WP_Error
	 */
	public static function refresh_token( $refresh_token ) {
		return self::request_token(
			array(
				'grant_type'    => 'refresh_token',
				'refresh_token' => $refresh_token,
			)
		);
	}

	private static function request_token( array $params ) {
		$response = wp_remote_post(
			self::TOKEN_URL,
			array(
				'timeout' => 15,
				'body'    => array_merge(
					$params,
					array(
						'client_id'     => WENETWORK_LINKEDIN_CLIENT_ID,
						'client_secret' => WENETWORK_LINKEDIN_CLIENT_SECRET,
					)
				),
			)
		);

		if ( is_wp_error( $response ) ) {
			return $response;
		}

		$body = json_decode( wp_remote_retrieve_body( $response ), true );

		if ( empty( $body['access_token'] ) ) {
			$message = $body['error_description'] ?? ( $body['error'] ?? 'Réponse LinkedIn invalide.' );
			return new WP_Error( 'wenetwork_li_token_failed', $message, $body );
		}

		$token = array(
			'access_token' => $body['access_token'],
			'expires_at'   => time() + (int) ( $body['expires_in'] ?? 5184000 ), // ~60 jours
		);

		if ( ! empty( $body['refresh_token'] ) ) {
			$token['refresh_token']      = $body['refresh_token'];
			$token['refresh_expires_at'] = time() + (int) ( $body['refresh_token_expires_in'] ?? 31536000 );
		}

		return $token;
	}

	/* ---------------------------------------------------------------- */
	/* Pages (organisations)                                             */
	/* ---------------------------------------------------------------- */

	/**
	 * Pages LinkedIn sur lesquelles l'utilisateur connecté a un rôle validé, quel qu'il soit
	 * (super admin, content admin, analyst...) : une agence est rarement super admin des Pages
	 * de ses clients. Si le rôle ne permet pas de lire les posts, la synchro le signalera.
	 *
	 * @return array|WP_Error Liste de {urn, id, name, vanity_name}.
	 */
	public static function fetch_administered_organizations( $access_token ) {
		$body = self::get(
			$access_token,
			'/organizationAcls',
			array(
				'q'     => 'roleAssignee',
				'state' => 'APPROVED',
				'count' => 100,
			)
		);

		if ( is_wp_error( $body ) ) {
			return $body;
		}

		$organizations = array();
		$seen          = array();

		foreach ( $body['elements'] ?? array() as $acl ) {
			// "organization" dans l'API versionnée, "organizationalTarget" dans l'ancienne API v2.
			$urn = $acl['organization'] ?? ( $acl['organizationalTarget'] ?? '' );
			$id  = self::urn_id( $urn );

			// Plusieurs rôles sur une même Page = plusieurs entrées : une seule suffit.
			if ( '' === $id || isset( $seen[ $id ] ) ) {
				continue;
			}
			$seen[ $id ] = true;

			$details = self::fetch_organization( $access_token, $id );

			$organizations[] = array(
				'urn'         => 'urn:li:organization:' . $id,
				'id'          => $id,
				'name'        => is_wp_error( $details ) ? $id : $details['name'],
				'vanity_name' => is_wp_error( $details ) ? '' : $details['vanity_name'],
			);
		}

		// LinkedIn a renvoyé des rôles mais aucun n'a pu être lu : format inattendu, on remonte
		// la réponse brute (URNs uniquement, aucune donnée sensible) pour pouvoir corriger.
		if ( empty( $organizations ) && ! empty( $body['elements'] ) ) {
			return new WP_Error(
				'wenetwork_li_acl_format',
				'Format de réponse LinkedIn inattendu : ' . substr( wp_json_encode( $body['elements'] ), 0, 400 )
			);
		}

		return $organizations;
	}

	/**
	 * @return array{name:string, vanity_name:string}|WP_Error
	 */
	public static function fetch_organization( $access_token, $organization_id ) {
		$body = self::get( $access_token, '/organizations/' . rawurlencode( $organization_id ) );

		if ( is_wp_error( $body ) ) {
			return $body;
		}

		return array(
			'name'        => (string) ( $body['localizedName'] ?? $organization_id ),
			'vanity_name' => (string) ( $body['vanityName'] ?? '' ),
		);
	}

	/**
	 * Nom, lien et nombre d'abonnés de la Page (bouton "Suivez-nous").
	 *
	 * @return array{username:string, followers_count:int, url:string}|WP_Error
	 */
	public static function fetch_profile( $access_token, $organization_urn ) {
		$id      = self::urn_id( $organization_urn );
		$details = self::fetch_organization( $access_token, $id );

		if ( is_wp_error( $details ) ) {
			return $details;
		}

		$size = self::get(
			$access_token,
			'/networkSizes/' . rawurlencode( $organization_urn ),
			array( 'edgeType' => 'COMPANY_FOLLOWED_BY_MEMBER' )
		);

		return array(
			'username'        => $details['name'],
			'followers_count' => is_wp_error( $size ) ? 0 : (int) ( $size['firstDegreeSize'] ?? 0 ),
			'url'             => '' !== $details['vanity_name']
				? 'https://www.linkedin.com/company/' . rawurlencode( $details['vanity_name'] ) . '/'
				: 'https://www.linkedin.com/company/' . rawurlencode( $id ) . '/',
		);
	}

	/* ---------------------------------------------------------------- */
	/* Posts                                                             */
	/* ---------------------------------------------------------------- */

	/**
	 * Derniers posts publics de la Page, normalisés au même format que les médias Instagram.
	 * Les posts sans visuel (texte seul) remontent avec media_type "TEXT".
	 *
	 * @return array|WP_Error
	 */
	public static function fetch_posts( $access_token, $organization_urn, $limit = 12 ) {
		$body = self::get(
			$access_token,
			'/posts',
			array(
				'q'      => 'author',
				'author' => $organization_urn,
				'count'  => min( 100, max( 1, $limit + 6 ) ), // marge pour les brouillons et posts non publics écartés
				'sortBy' => 'LAST_MODIFIED',
			)
		);

		if ( is_wp_error( $body ) ) {
			return $body;
		}

		$posts = array_filter(
			$body['elements'] ?? array(),
			static function ( $post ) {
				return 'PUBLISHED' === ( $post['lifecycleState'] ?? 'PUBLISHED' )
					&& 'PUBLIC' === ( $post['visibility'] ?? 'PUBLIC' );
			}
		);

		// Collecte des URNs de médias à résoudre en une requête par type.
		$image_urns = array();
		$video_urns = array();

		foreach ( $posts as $post ) {
			foreach ( self::post_media_urns( $post ) as $urn ) {
				if ( 0 === strpos( $urn, 'urn:li:video:' ) ) {
					$video_urns[] = $urn;
				} else {
					$image_urns[] = $urn;
				}
			}
		}

		$images = self::resolve_media( $access_token, '/images', $image_urns );
		$videos = self::resolve_media( $access_token, '/videos', $video_urns );
		$social = self::fetch_social_metadata( $access_token, array_column( $posts, 'id' ) );

		$items = array();

		foreach ( $posts as $post ) {
			$item = self::normalize_post( $post, $images, $videos, $social );

			if ( null !== $item ) {
				$items[] = $item;
			}

			if ( count( $items ) >= $limit ) {
				break;
			}
		}

		return $items;
	}

	/**
	 * @return string[] URNs image/vidéo du post, dans l'ordre d'affichage.
	 */
	private static function post_media_urns( array $post ) {
		$content = $post['content'] ?? array();

		if ( ! empty( $content['media']['id'] ) ) {
			return array( $content['media']['id'] );
		}

		if ( ! empty( $content['multiImage']['images'] ) ) {
			return array_values( array_filter( array_column( $content['multiImage']['images'], 'id' ) ) );
		}

		if ( ! empty( $content['article']['thumbnail'] ) ) {
			return array( $content['article']['thumbnail'] );
		}

		return array();
	}

	private static function normalize_post( array $post, array $images, array $videos, array $social ) {
		$content    = $post['content'] ?? array();
		$urns       = self::post_media_urns( $post );
		$first      = $urns[0] ?? '';
		$media_type = 'TEXT';
		$media_url  = '';
		$thumbnail  = '';

		if ( 0 === strpos( $first, 'urn:li:video:' ) && ! empty( $videos[ $first ]['thumbnail'] ) ) {
			$media_type = 'VIDEO';
			$media_url  = $videos[ $first ]['downloadUrl'] ?? '';
			$thumbnail  = $videos[ $first ]['thumbnail'];
		} elseif ( '' !== $first && ! empty( $images[ $first ]['downloadUrl'] ) ) {
			$media_type = ! empty( $content['multiImage'] ) ? 'CAROUSEL_ALBUM' : 'IMAGE';
			$media_url  = $images[ $first ]['downloadUrl'];
			$thumbnail  = $media_url;
		}

		$caption = self::clean_commentary( (string) ( $post['commentary'] ?? '' ) );

		// Ni visuel exploitable ni texte (ex. simple repartage) : rien à afficher.
		if ( 'TEXT' === $media_type && '' === $caption ) {
			return null;
		}

		$id      = (string) $post['id'];
		$meta    = $social[ $id ] ?? array();
		$likes   = 0;

		foreach ( $meta['reactionSummaries'] ?? array() as $summary ) {
			$likes += (int) ( $summary['count'] ?? 0 );
		}

		$published_ms = (int) ( $post['publishedAt'] ?? ( $post['createdAt'] ?? 0 ) );

		return array(
			// Identifiant sûr pour un nom de fichier (le cache média s'en sert).
			'id'             => 'li-' . preg_replace( '/[^A-Za-z0-9]+/', '-', $id ),
			'caption'        => $caption,
			'media_type'     => $media_type,
			'media_url'      => $media_url,
			'thumbnail'      => $thumbnail,
			'permalink'      => 'https://www.linkedin.com/feed/update/' . $id . '/',
			'timestamp'      => $published_ms ? gmdate( 'c', (int) ( $published_ms / 1000 ) ) : '',
			'like_count'     => $likes,
			'comments_count' => (int) ( $meta['commentSummary']['count'] ?? 0 ),
		);
	}

	/**
	 * Le texte des posts utilise la syntaxe "little text" de LinkedIn : mentions
	 * @[Nom](urn:li:organization:123), hashtags {hashtag|\#|mot}, caractères échappés.
	 */
	private static function clean_commentary( $text ) {
		$text = preg_replace( '/@\[([^\]]*)\]\([^)]*\)/u', '$1', $text );
		$text = preg_replace( '/\{hashtag\|\\\\?#\|([^}]*)\}/u', '#$1', $text );
		$text = preg_replace( '/\\\\([^A-Za-z0-9\s])/u', '$1', $text );

		return trim( (string) $text );
	}

	/**
	 * @return array Map URN => données du média (downloadUrl, thumbnail...).
	 */
	private static function resolve_media( $access_token, $path, array $urns ) {
		$urns = array_values( array_unique( $urns ) );

		if ( empty( $urns ) ) {
			return array();
		}

		$body = self::get( $access_token, $path, array(), self::restli_ids_query( $urns ) );

		if ( is_wp_error( $body ) ) {
			wenetwork_social_log( 'linkedin-media', $body->get_error_message() );
			return array();
		}

		return is_array( $body['results'] ?? null ) ? $body['results'] : array();
	}

	/**
	 * Réactions et commentaires des posts. Non bloquant : en cas d'erreur, compteurs à 0.
	 *
	 * @return array Map URN du post => métadonnées.
	 */
	private static function fetch_social_metadata( $access_token, array $post_urns ) {
		$post_urns = array_values( array_filter( array_unique( $post_urns ) ) );

		if ( empty( $post_urns ) ) {
			return array();
		}

		$body = self::get( $access_token, '/socialMetadata', array(), self::restli_ids_query( $post_urns ) );

		if ( is_wp_error( $body ) ) {
			wenetwork_social_log( 'linkedin-social-metadata', $body->get_error_message() );
			return array();
		}

		return is_array( $body['results'] ?? null ) ? $body['results'] : array();
	}

	/* ---------------------------------------------------------------- */
	/* HTTP                                                              */
	/* ---------------------------------------------------------------- */

	/**
	 * Paramètre "ids=List(...)" au format Rest.li 2.0 : les URNs sont encodées une à une,
	 * mais les parenthèses et virgules de la liste ne doivent pas l'être.
	 */
	private static function restli_ids_query( array $urns ) {
		return 'ids=List(' . implode( ',', array_map( 'rawurlencode', $urns ) ) . ')';
	}

	/**
	 * @param string $raw_query Partie de query string déjà encodée, ajoutée telle quelle.
	 * @return array|WP_Error Corps JSON décodé.
	 */
	private static function get( $access_token, $path, array $query = array(), $raw_query = '' ) {
		$url   = self::REST_BASE_URL . $path;
		$parts = array();

		if ( ! empty( $query ) ) {
			$parts[] = http_build_query( $query, '', '&', PHP_QUERY_RFC3986 );
		}
		if ( '' !== $raw_query ) {
			$parts[] = $raw_query;
		}
		if ( ! empty( $parts ) ) {
			$url .= '?' . implode( '&', $parts );
		}

		$response = wp_remote_get(
			$url,
			array(
				'timeout' => 15,
				'headers' => array(
					'Authorization'             => 'Bearer ' . $access_token,
					'LinkedIn-Version'          => defined( 'WENETWORK_LINKEDIN_API_VERSION' ) ? WENETWORK_LINKEDIN_API_VERSION : self::DEFAULT_API_VERSION,
					'X-Restli-Protocol-Version' => '2.0.0',
				),
			)
		);

		if ( is_wp_error( $response ) ) {
			return $response;
		}

		$status = (int) wp_remote_retrieve_response_code( $response );
		$body   = json_decode( wp_remote_retrieve_body( $response ), true );

		if ( $status < 200 || $status >= 300 ) {
			$message = is_array( $body ) ? ( $body['message'] ?? '' ) : '';

			return new WP_Error(
				401 === $status ? 'wenetwork_li_unauthorized' : 'wenetwork_li_api_error',
				sprintf( 'LinkedIn API %s (HTTP %d)%s', $path, $status, '' !== $message ? ' : ' . $message : '' ),
				array( 'status' => $status, 'body' => $body )
			);
		}

		return is_array( $body ) ? $body : array();
	}

	private static function urn_id( $urn ) {
		$urn = (string) $urn;
		$pos = strrpos( $urn, ':' );

		return false === $pos ? $urn : substr( $urn, $pos + 1 );
	}
}
