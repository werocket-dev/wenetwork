import { Card, CardBody, CardHeader } from '@wordpress/components';
import { useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

import { buildShortcode, FOLLOW_DEFAULTS, followAtts } from '../shortcode';
import { Color, Select } from './fields';
import Preview from './Preview';
import ShortcodeOutput from './ShortcodeOutput';

export default function FollowGenerator( { refreshKey } ) {
	const [ settings, setSettings ] = useState( FOLLOW_DEFAULTS );

	const update = ( name, value ) =>
		setSettings( ( current ) => ( { ...current, [ name ]: value } ) );
	const field = { settings, update };

	const atts = followAtts( settings );

	return (
		<Card className="wenetwork-card wenetwork-generator">
			<CardHeader>
				<div>
					<h2 className="wenetwork-card__title">
						{ __( 'Bouton "Suivez-nous"', 'wenetwork-social' ) }
					</h2>
					<p className="wenetwork-muted">
						{ __(
							"Affiche le nom du compte et son nombre d'abonnés, avec un lien direct vers le profil Instagram.",
							'wenetwork-social'
						) }
					</p>
				</div>
			</CardHeader>
			<CardBody className="wenetwork-generator__body">
				<div className="wenetwork-generator__settings wenetwork-generator__settings--plain">
					<Select
						name="style"
						label={ __( 'Style', 'wenetwork-social' ) }
						options={ [
							{
								value: 'gradient',
								label: __(
									'Dégradé Instagram',
									'wenetwork-social'
								),
							},
							{
								value: 'solid',
								label: __( 'Couleur unie', 'wenetwork-social' ),
							},
						] }
						{ ...field }
					/>
					{ 'solid' === settings.style && (
						<Color
							name="color"
							label={ __( 'Couleur', 'wenetwork-social' ) }
							{ ...field }
						/>
					) }
				</div>

				<div className="wenetwork-generator__result">
					<ShortcodeOutput
						code={ buildShortcode(
							'wenetwork_social_follow',
							atts
						) }
					/>
					<Preview
						shortcode="follow"
						atts={ atts }
						refreshKey={ refreshKey }
						devices={ false }
					/>
				</div>
			</CardBody>
		</Card>
	);
}
