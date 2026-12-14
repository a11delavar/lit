import { notEqual, type PropertyDeclaration, type ReactiveElement } from 'lit'
import { property as litProperty } from 'lit/decorators.js'
import { updated } from './updated/updated.js'
import { type UpdatedCallback } from './updated/UpdatedController.js'
import { associatedEvent, bindingDefaultProperty } from './bind/index.js'

/** Keeps the property in the object of the container property, under its own name. */
const keepIn = (prototype: ReactiveElement, propertyKey: PropertyKey, container: PropertyKey, hasChanged = notEqual) => {
	if (Object.hasOwn(prototype, propertyKey)) {
		throw new Error(`The property "${String(propertyKey)}" of ${prototype.constructor.name} is kept in "${String(container)}" and cannot have an accessor of its own`)
	}

	const requestUpdate = prototype.requestUpdate
	prototype.requestUpdate = function (this: any, name, oldValue, ...rest) {
		requestUpdate.call(this, name, oldValue, ...rest)
		// A subclass can redeclare the property out of the container
		if (name === container && this.constructor.getPropertyOptions(propertyKey).in === container) {
			this.requestUpdate(propertyKey, (oldValue as any)?.[propertyKey])
		}
	}

	// Lit wraps this accessor, requesting the update of the property itself
	Object.defineProperty(prototype, propertyKey, {
		configurable: true,
		get(this: any) {
			return this[container]?.[propertyKey]
		},
		set(this: any, value: unknown) {
			if (hasChanged(value, this[propertyKey])) {
				this[container] = { ...this[container], [propertyKey]: value }
			}
		},
	})
}

/**
 * Declares a reactive property as Lit's `property` does, with options to observe it, to bind to it, and to keep it in the object of another property.
 *
 * @example
 * ```ts
 * class UserSelect extends Component {
 * 	@property({ type: Object }) parameters?: { readonly enabledOnly?: boolean, readonly role?: string }
 * 	@property({ in: 'parameters', type: Boolean }) enabledOnly = false
 * 	@property({ in: 'parameters' }) role?: string
 * }
 * ```
 * `<user-select role='admin'>` has the parameters `{ enabledOnly: false, role: 'admin' }`.
 */
export const property = <T, Component extends ReactiveElement = ReactiveElement, In extends keyof Component = never>(options?: PropertyDeclaration & {
	/** Called after every update in which the property changed, with its new and its old value. */
	updated?: UpdatedCallback<T>
	/** Makes it the property `bind` targets when placed on the element itself rather than on one of its properties. */
	bindingDefault?: boolean
	/** The event the element dispatches when the property changes, which `bind` listens to. */
	event?: string
	/**
	 * The property of the element whose object holds this one, under this one's name.
	 * Reading it reads that key, whoever assigned the object. Writing it assigns a copy of the object with the new value,
	 * never mutating the object, unless `hasChanged` finds the value unchanged. The object may be absent.
	 * An initializer is such a write, so an object assigned later holds only what it was given.
	 * The property keeps its attribute, reflection, `updated` and place among the changed properties of an update.
	 */
	in?: In
}) => {
	return (prototype: Component, propertyKey: keyof NonNullable<Component[In]>) => {
		if (options?.updated) {
			updated(options.updated)(prototype, propertyKey)
		}

		if (options?.bindingDefault) {
			bindingDefaultProperty()(prototype, propertyKey)
		}

		if (options?.event) {
			associatedEvent(options.event)(prototype, propertyKey)
		}

		if (options?.in) {
			keepIn(prototype, propertyKey, options.in, options.hasChanged)
		}

		return litProperty(options)(prototype, propertyKey)
	}
}
