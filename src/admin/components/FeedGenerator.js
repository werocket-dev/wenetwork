import {
	Card,
	CardBody,
	CardHeader,
	Panel,
	PanelBody,
} from '@wordpress/components';
import { useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

import { buildShortcode, FEED_DEFAULTS, feedAtts } from '../shortcode';
import { Color, Range, Select, Toggle } from './fields';
import Preview from './Preview';
import ShortcodeOutput from './ShortcodeOutput';

export default function FeedGenerator( { refreshKey } ) {
	const [ settings, setSettings ] = useState( FEED_DEFAULTS );

	const update = ( name, value ) =>
		setSettings( ( current ) => ( { ...current, [ name ]: value } ) );
	const field = { settings, update };

	const atts = feedAtts( settings );
	const noLightboxHelp = __(
		'Au clic, le visiteur est renvoyé vers Instagram.',
		'wenetwork-social'
	);
	const isCarousel = 'carousel' === settings.layout;

	const filterOptions = [
		{ value: 'all', label: __( 'Tout', 'wenetwork-social' ) },
		{ value: 'IMAGE', label: __( 'Photos', 'wenetwork-social' ) },
		{ value: 'VIDEO', label: __( 'Vidéos / Reels', 'wenetwork-social' ) },
		{
			value: 'CAROUSEL_ALBUM',
			label: __( 'Carrousels', 'wenetwork-social' ),
		},
	];

	return (
		<Card className="wenetwork-card wenetwork-generator">
			<CardHeader>
				<div>
					<h2 className="wenetwork-card__title">
						{ __(
							"Personnalisation de l'affichage",
							'wenetwork-social'
						) }
					</h2>
					<p className="wenetwork-muted">
						{ __(
							"Règle l'affichage, vérifie le résultat dans l'aperçu, puis copie le code dans un élément « Shortcode » de Breakdance.",
							'wenetwork-social'
						) }
					</p>
				</div>
			</CardHeader>
			<CardBody className="wenetwork-generator__body">
				<Panel className="wenetwork-generator__settings">
					<PanelBody title={ __( 'Contenu', 'wenetwork-social' ) }>
						<Select
							name="filter"
							label={ __(
								'Type de contenu',
								'wenetwork-social'
							) }
							options={ filterOptions }
							{ ...field }
						/>
						<Range
							name="count"
							label={ __(
								'Nombre de posts',
								'wenetwork-social'
							) }
							min={ 1 }
							max={ 24 }
							{ ...field }
						/>
						<Select
							name="show_text"
							label={ __(
								"Texte du post sous l'image",
								'wenetwork-social'
							) }
							options={ [
								{
									value: 'no',
									label: __( 'Non', 'wenetwork-social' ),
								},
								{
									value: 'excerpt',
									label: __(
										'Extrait (3 lignes)',
										'wenetwork-social'
									),
								},
								{
									value: 'full',
									label: __(
										'En entier',
										'wenetwork-social'
									),
								},
							] }
							{ ...field }
						/>
					</PanelBody>

					<PanelBody
						title={ __( 'Mise en page', 'wenetwork-social' ) }
					>
						<Select
							name="layout"
							label={ __(
								"Type d'affichage",
								'wenetwork-social'
							) }
							options={ [
								{
									value: 'grid',
									label: __( 'Grille', 'wenetwork-social' ),
								},
								{
									value: 'carousel',
									label: __(
										'Carrousel',
										'wenetwork-social'
									),
								},
							] }
							{ ...field }
						/>
						<Range
							name="columns"
							label={ __(
								'Colonnes / images visibles par vue',
								'wenetwork-social'
							) }
							min={ 1 }
							max={ 6 }
							{ ...field }
						/>
						{ isCarousel && (
							<Toggle
								name="autoplay"
								label={ __(
									'Faire défiler tout seul (en plus des flèches)',
									'wenetwork-social'
								) }
								{ ...field }
							/>
						) }
						{ isCarousel && 'yes' === settings.autoplay && (
							<Range
								name="autoplay_speed"
								label={ __(
									'Vitesse de défilement (secondes)',
									'wenetwork-social'
								) }
								min={ 1 }
								max={ 20 }
								{ ...field }
							/>
						) }
						<Select
							name="ratio"
							label={ __(
								'Format des images',
								'wenetwork-social'
							) }
							options={ [
								{
									value: 'square',
									label: __( 'Carré', 'wenetwork-social' ),
								},
								{
									value: 'portrait',
									label: __(
										'Portrait (4:5)',
										'wenetwork-social'
									),
								},
								{
									value: 'landscape',
									label: __(
										'Paysage (1.91:1)',
										'wenetwork-social'
									),
								},
								{
									value: 'original',
									label: __(
										'Original (garder les proportions)',
										'wenetwork-social'
									),
								},
							] }
							{ ...field }
						/>
						<Range
							name="gap"
							label={ __(
								'Espacement entre les posts (px)',
								'wenetwork-social'
							) }
							min={ 0 }
							max={ 60 }
							{ ...field }
						/>
						<Toggle
							name="lightbox"
							label={ __(
								'Ouvrir en grand au clic (sans quitter le site)',
								'wenetwork-social'
							) }
							help={
								'yes' === settings.lightbox
									? undefined
									: noLightboxHelp
							}
							{ ...field }
						/>
					</PanelBody>

					<PanelBody
						title={ __( 'Style visuel', 'wenetwork-social' ) }
						initialOpen={ false }
					>
						<Range
							name="radius"
							label={ __(
								'Rayon des bordures (px)',
								'wenetwork-social'
							) }
							min={ 0 }
							max={ 40 }
							{ ...field }
						/>
						<Range
							name="border_width"
							label={ __(
								'Épaisseur de bordure (px)',
								'wenetwork-social'
							) }
							min={ 0 }
							max={ 10 }
							{ ...field }
						/>
						{ Number( settings.border_width ) > 0 && (
							<Color
								name="border_color"
								label={ __(
									'Couleur de bordure',
									'wenetwork-social'
								) }
								{ ...field }
							/>
						) }
						<Select
							name="shadow"
							label={ __( 'Ombrage', 'wenetwork-social' ) }
							options={ [
								{
									value: 'none',
									label: __( 'Aucun', 'wenetwork-social' ),
								},
								{
									value: 'light',
									label: __( 'Léger', 'wenetwork-social' ),
								},
								{
									value: 'strong',
									label: __( 'Prononcé', 'wenetwork-social' ),
								},
							] }
							{ ...field }
						/>
						<Toggle
							name="show_stats"
							label={ __(
								'Likes / commentaires au survol',
								'wenetwork-social'
							) }
							{ ...field }
						/>
					</PanelBody>
				</Panel>

				<div className="wenetwork-generator__result">
					<ShortcodeOutput
						code={ buildShortcode( 'wenetwork_social_feed', atts ) }
					/>
					<Preview
						shortcode="feed"
						atts={ atts }
						refreshKey={ refreshKey }
					/>
				</div>
			</CardBody>
		</Card>
	);
}
