import {
	BaseControl,
	RangeControl,
	SelectControl,
	ToggleControl,
} from '@wordpress/components';
import { useInstanceId } from '@wordpress/compose';

/*
 * Champs du générateur, reliés directement à un attribut du shortcode.
 * Chaque champ reçoit : name (attribut), settings (valeurs), update(name, value).
 */

export function Select( { name, label, options, settings, update } ) {
	return (
		<SelectControl
			__next40pxDefaultSize
			__nextHasNoMarginBottom
			label={ label }
			value={ String( settings[ name ] ) }
			options={ options }
			onChange={ ( value ) => update( name, value ) }
		/>
	);
}

export function Range( { name, label, min, max, settings, update } ) {
	return (
		<RangeControl
			__next40pxDefaultSize
			__nextHasNoMarginBottom
			label={ label }
			value={ Number( settings[ name ] ) }
			min={ min }
			max={ max }
			onChange={ ( value ) =>
				update( name, undefined === value ? min : value )
			}
		/>
	);
}

/**
 * Interrupteur pour les attributs « yes » / « no ».
 *
 * @param {Object}   props
 * @param {string}   props.name     Attribut du shortcode.
 * @param {string}   props.label
 * @param {string}   props.help
 * @param {Object}   props.settings
 * @param {Function} props.update
 */
export function Toggle( { name, label, help, settings, update } ) {
	return (
		<ToggleControl
			__nextHasNoMarginBottom
			label={ label }
			help={ help }
			checked={ 'yes' === settings[ name ] }
			onChange={ ( checked ) => update( name, checked ? 'yes' : 'no' ) }
		/>
	);
}

export function Color( { name, label, settings, update } ) {
	const id = useInstanceId( Color, 'wenetwork-color' );

	return (
		<BaseControl id={ id } label={ label } __nextHasNoMarginBottom>
			<div className="wenetwork-color">
				<input
					id={ id }
					type="color"
					value={ settings[ name ] }
					onChange={ ( event ) => update( name, event.target.value ) }
				/>
				<code>{ settings[ name ].toUpperCase() }</code>
			</div>
		</BaseControl>
	);
}
