import { ComponentTestFixture } from '@a11d/lit-testing'
import { bind, Component, component, event, html, query, state, type PropertyValues } from './index.js'
import { getAssociatedEvent } from './bind/associatedEvent/getAssociatedEvent.js'
import { property } from './property.js'

type SearchParameters = {
	readonly enabledOnly?: boolean
	readonly level?: number | null
	readonly keyword?: string
	readonly ids?: ReadonlyArray<number>
}

/** Records the changed properties of every update. */
abstract class RecordingComponent extends Component {
	readonly updates = new Array<PropertyValues>()

	protected override willUpdate(changedProperties: PropertyValues) {
		this.updates.push(new Map(changedProperties))
	}
}

const changes = (...entries: Array<[PropertyKey, unknown]>) => new Map(entries)

describe('property', () => {
	describe('in', () => {
		@component('lit-test-property-in')
		class TestComponent extends RecordingComponent {
			readonly keywordUpdated = vi.fn()

			@property({ type: Object }) parameters?: SearchParameters | null
			@property({ in: 'parameters', type: Boolean }) enabledOnly = false
			@property({ in: 'parameters', type: Number, reflect: true }) level?: number | null
			@property({
				in: 'parameters',
				updated(this: TestComponent, value: string, oldValue: string) { this.keywordUpdated(value, oldValue) },
			}) keyword?: string

			@property({
				in: 'parameters',
				type: Array,
				hasChanged: (value?: ReadonlyArray<number>, oldValue?: ReadonlyArray<number>) => String(value) !== String(oldValue),
			}) ids?: ReadonlyArray<number>
		}

		describe('reading and writing', () => {
			const fixture = new ComponentTestFixture(() => new TestComponent())

			it('should read the key of the container named as the property', () => {
				fixture.component.parameters = { keyword: 'a', level: 2 }

				expect(fixture.component.keyword).toBe('a')
				expect(fixture.component.level).toBe(2)
			})

			it('should read undefined when the container lacks the key', () => {
				fixture.component.parameters = {}

				expect(fixture.component.keyword).toBeUndefined()
			})

			it.each([undefined, null])('should read undefined when the container is %s', container => {
				fixture.component.parameters = container

				expect(fixture.component.keyword).toBeUndefined()
			})

			it('should write by replacing the container with a copy holding the value, without mutating it', () => {
				const parameters = Object.freeze({ keyword: 'a', level: 2 })
				fixture.component.parameters = parameters

				fixture.component.keyword = 'b'

				expect(fixture.component.parameters).toEqual({ keyword: 'b', level: 2 })
				expect(fixture.component.parameters).not.toBe(parameters)
				expect(parameters).toEqual({ keyword: 'a', level: 2 })
			})

			it.each([undefined, null])('should create the container when it is %s', container => {
				fixture.component.parameters = container

				fixture.component.keyword = 'a'

				expect(fixture.component.parameters).toEqual({ keyword: 'a' })
			})

			it('should keep the container when written the value it holds', () => {
				const parameters = { keyword: 'a' }
				fixture.component.parameters = parameters

				fixture.component.keyword = 'a'

				expect(fixture.component.parameters).toBe(parameters)
			})

			it('should leave an absent container absent when written undefined', () => {
				fixture.component.parameters = undefined

				fixture.component.keyword = undefined

				expect(fixture.component.parameters).toBeUndefined()
			})

			it('should keep the key when written undefined', () => {
				fixture.component.parameters = { keyword: 'a' }

				fixture.component.keyword = undefined

				expect(fixture.component.parameters).toEqual({ keyword: undefined })
				expect('keyword' in fixture.component.parameters!).toBe(true)
			})

			it('should keep several properties in one container', () => {
				fixture.component.keyword = 'a'
				fixture.component.level = 3
				fixture.component.enabledOnly = true

				expect(fixture.component.parameters).toEqual({ enabledOnly: true, level: 3, keyword: 'a' })
			})

			it('should compare by the hasChanged of the property', () => {
				fixture.component.ids = [1, 2]
				const parameters = fixture.component.parameters

				fixture.component.ids = [1, 2]
				expect(fixture.component.parameters).toBe(parameters)

				fixture.component.ids = [1, 3]
				expect(fixture.component.parameters).toEqual({ enabledOnly: false, ids: [1, 3] })
			})
		})

		describe('updating', () => {
			const fixture = new ComponentTestFixture(() => new TestComponent())

			it('should count a default among the changed properties of the first update', () => {
				expect(fixture.component.updates).toEqual([changes(['parameters', undefined], ['enabledOnly', undefined])])
			})

			it('should count itself and its container among the changed properties when written', async () => {
				const parameters = fixture.component.parameters

				fixture.component.keyword = 'a'
				await fixture.updateComplete

				expect(fixture.component.updates.at(-1)).toEqual(changes(['parameters', parameters], ['keyword', undefined]))
			})

			it('should give the value before the update as the old one', async () => {
				fixture.component.keyword = 'a'
				await fixture.updateComplete

				fixture.component.keyword = 'b'
				fixture.component.keyword = 'c'
				await fixture.updateComplete

				expect(fixture.component.updates.at(-1)!.get('keyword')).toBe('a')
			})

			it('should update once for several writes', async () => {
				fixture.component.keyword = 'a'
				fixture.component.level = 3
				fixture.component.enabledOnly = true
				await fixture.updateComplete

				expect(fixture.component.updates.length).toBe(2)
			})

			it('should not update when written the value it holds', async () => {
				fixture.component.keyword = 'a'
				await fixture.updateComplete

				fixture.component.keyword = 'a'

				expect(fixture.component.isUpdatePending).toBe(false)
			})

			it('should call updated with the new and the old value when written', async () => {
				fixture.component.keyword = 'a'
				await fixture.updateComplete
				fixture.component.keyword = 'b'
				await fixture.updateComplete

				expect(fixture.component.keywordUpdated.mock.calls).toEqual([['a', undefined], ['b', 'a']])
			})

			it('should count as changed when the container assigned holds another value under its key', async () => {
				fixture.component.keyword = 'a'
				await fixture.updateComplete
				const parameters = fixture.component.parameters

				fixture.component.parameters = { enabledOnly: false, keyword: 'b' }
				await fixture.updateComplete

				expect(fixture.component.updates.at(-1)).toEqual(changes(['parameters', parameters], ['keyword', 'a']))
				expect(fixture.component.keywordUpdated).toHaveBeenLastCalledWith('b', 'a')
			})

			it('should not count as changed when the container assigned holds the same value under its key', async () => {
				fixture.component.keyword = 'a'
				await fixture.updateComplete
				const parameters = fixture.component.parameters

				fixture.component.parameters = { ...parameters, level: 5 }
				await fixture.updateComplete

				expect(fixture.component.updates.at(-1)).toEqual(changes(['parameters', parameters], ['level', undefined]))
				expect(fixture.component.keywordUpdated).toHaveBeenCalledTimes(1)
			})

			it('should count as changed when the container is removed', async () => {
				fixture.component.keyword = 'a'
				await fixture.updateComplete

				fixture.component.parameters = undefined
				await fixture.updateComplete

				expect(fixture.component.updates.at(-1)!.get('keyword')).toBe('a')
				expect(fixture.component.keywordUpdated).toHaveBeenLastCalledWith(undefined, 'a')
			})

			it('should count as changed when an update of its mutated container is requested', async () => {
				const parameters = { keyword: 'a' }
				fixture.component.parameters = parameters
				await fixture.updateComplete

				parameters.keyword = 'b'
				fixture.component.requestUpdate('parameters', { keyword: 'a' })
				await fixture.updateComplete

				expect(fixture.component.updates.at(-1)!.get('keyword')).toBe('a')
				expect(fixture.component.keywordUpdated).toHaveBeenLastCalledWith('b', 'a')
			})
		})

		describe('in a container with a hasChanged of its own', () => {
			@component('lit-test-property-in-compared')
			class ComparedComponent extends RecordingComponent {
				@property({
					type: Object,
					hasChanged: (value: unknown, oldValue: unknown) => JSON.stringify(value) !== JSON.stringify(oldValue),
				}) parameters?: SearchParameters

				@property({ in: 'parameters' }) keyword?: string
				@property({ in: 'parameters', type: Array }) ids?: ReadonlyArray<number>
			}

			const fixture = new ComponentTestFixture(() => new ComparedComponent())

			it('should count as changed by its own hasChanged when the container does not', async () => {
				const ids = [1]
				fixture.component.ids = ids
				await fixture.updateComplete

				fixture.component.ids = [1]
				await fixture.updateComplete

				expect(fixture.component.updates.at(-1)).toEqual(changes(['ids', ids]))
				expect(fixture.component.parameters!.ids).not.toBe(ids)
			})

			it('should not update when the container assigned is another object holding the same', async () => {
				fixture.component.keyword = 'a'
				await fixture.updateComplete

				fixture.component.parameters = { keyword: 'a' }

				expect(fixture.component.isUpdatePending).toBe(false)
			})
		})

		describe('attributes', () => {
			const fixture = new ComponentTestFixture(() => new TestComponent())

			it('should convert the attribute by the type of the property', () => {
				fixture.component.setAttribute('enabledonly', '')
				fixture.component.setAttribute('level', '3')

				expect(fixture.component.parameters).toEqual({ enabledOnly: true, level: 3 })
			})

			it('should keep the container when the attribute is set to the value it has', () => {
				fixture.component.setAttribute('enabledonly', '')
				fixture.component.setAttribute('level', '3')
				const parameters = fixture.component.parameters

				fixture.component.setAttribute('enabledonly', '')
				fixture.component.setAttribute('level', '3')

				expect(fixture.component.parameters).toBe(parameters)
			})

			it('should write what the removed attribute converts to', () => {
				fixture.component.setAttribute('enabledonly', '')
				fixture.component.setAttribute('level', '3')

				fixture.component.removeAttribute('enabledonly')
				fixture.component.removeAttribute('level')

				expect(fixture.component.parameters).toEqual({ enabledOnly: false, level: null })
			})

			it('should reflect a write to the attribute', async () => {
				fixture.component.level = 3
				await fixture.updateComplete
				expect(fixture.component.getAttribute('level')).toBe('3')

				fixture.component.level = undefined
				await fixture.updateComplete
				expect(fixture.component.hasAttribute('level')).toBe(false)
			})

			it('should reflect the key of an assigned container to the attribute', async () => {
				fixture.component.parameters = { level: 4 }
				await fixture.updateComplete
				expect(fixture.component.getAttribute('level')).toBe('4')

				fixture.component.parameters = undefined
				await fixture.updateComplete
				expect(fixture.component.hasAttribute('level')).toBe(false)
			})

			it('should not reflect back the attribute it was written by', async () => {
				const setAttribute = vi.spyOn(fixture.component, 'setAttribute')

				fixture.component.setAttribute('level', '3')
				await fixture.updateComplete

				expect(setAttribute).toHaveBeenCalledTimes(1)
				expect(fixture.component.level).toBe(3)
			})
		})

		describe('in a template', () => {
			const fixture = new ComponentTestFixture<TestComponent>(html`<lit-test-property-in enabledonly level='3' .keyword=${'a'}></lit-test-property-in>`)

			it('should gather the attributes and properties in the container', () => {
				expect(fixture.component.parameters).toEqual({ enabledOnly: true, level: 3, keyword: 'a' })
			})
		})

		describe('on an element defined after it was created', () => {
			let element: TestComponent

			const parse = (markup: string) => {
				document.body.insertAdjacentHTML('beforeend', markup)
				element = document.body.lastElementChild as TestComponent
			}

			const define = (tag: string) => {
				customElements.define(tag, class extends TestComponent { })
				return element.updateComplete
			}

			afterEach(() => element.remove())

			it('should take the attributes of the markup into the container', async () => {
				parse('<lit-test-property-in-markup enabledonly level="3"></lit-test-property-in-markup>')

				await define('lit-test-property-in-markup')

				expect(element.parameters).toEqual({ enabledOnly: true, level: 3 })
				expect(element.updates.length).toBe(1)
			})

			it('should take a property set before into the container', async () => {
				parse('<lit-test-property-in-property-before></lit-test-property-in-property-before>')
				element.keyword = 'a'

				await define('lit-test-property-in-property-before')

				expect(element.parameters).toEqual({ enabledOnly: false, keyword: 'a' })
				expect(Object.hasOwn(element, 'keyword')).toBe(false)
			})

			it('should hold only what a container set before was given', async () => {
				parse('<lit-test-property-in-container-before></lit-test-property-in-container-before>')
				element.parameters = { keyword: 'a' }

				await define('lit-test-property-in-container-before')

				expect(element.parameters).toEqual({ keyword: 'a' })
				expect(element.enabledOnly).toBeUndefined()
			})

			it('should write a property set before into the container set before', async () => {
				parse('<lit-test-property-in-both-before></lit-test-property-in-both-before>')
				element.level = 3
				element.parameters = { keyword: 'a' }

				await define('lit-test-property-in-both-before')

				expect(element.parameters).toEqual({ keyword: 'a', level: 3 })
				expect(element.getAttribute('level')).toBe('3')
			})
		})

		describe('with a default', () => {
			class ConstructedComponent extends Component {
				@property({ type: Object }) parameters: SearchParameters

				constructor(parameters: SearchParameters = {}) {
					super()
					this.parameters = parameters
				}
			}

			@component('lit-test-property-in-default')
			class DefaultComponent extends ConstructedComponent {
				@property({ in: 'parameters' }) keyword = 'default'
				@property({ in: 'parameters', type: Number }) level = 1
			}

			@component('lit-test-property-in-default-before-container')
			class DefaultBeforeContainerComponent extends Component {
				@property({ in: 'parameters' }) keyword = 'default'
				@property({ type: Object }) parameters: SearchParameters = { level: 1 }
			}

			@component('lit-test-property-in-default-after-container')
			class DefaultAfterContainerComponent extends Component {
				@property({ type: Object }) parameters: SearchParameters = { level: 1 }
				@property({ in: 'parameters' }) keyword = 'default'
			}

			it('should hold the default in the container', () => {
				expect(new TestComponent().parameters).toEqual({ enabledOnly: false })
			})

			it('should add the default to the container its base class constructed, without mutating it', () => {
				const parameters = Object.freeze({ ids: [1] })

				expect(new DefaultComponent(parameters).parameters).toEqual({ ids: [1], keyword: 'default', level: 1 })
				expect(parameters).toEqual({ ids: [1] })
			})

			it('should add the default to the container initialized before it', () => {
				expect(new DefaultAfterContainerComponent().parameters).toEqual({ level: 1, keyword: 'default' })
			})

			it('should write the default over the key of the container constructed, as an initializer is a write', () => {
				expect(new DefaultComponent({ keyword: 'given' }).keyword).toBe('default')
			})

			it('should lose the default to the initializer of a container declared after it', () => {
				expect(new DefaultBeforeContainerComponent().parameters).toEqual({ level: 1 })
			})

			it('should read what a container assigned later holds', () => {
				const component = new DefaultComponent()

				component.parameters = { level: 2 }

				expect(component.level).toBe(2)
				expect(component.keyword).toBeUndefined()
			})
		})

		describe('inherited', () => {
			class BaseComponent extends RecordingComponent {
				@property({ type: Object }) parameters?: SearchParameters
				@property({ type: Object }) otherParameters?: SearchParameters
				@property({ in: 'parameters' }) keyword?: string
			}

			@component('lit-test-property-in-extended')
			class ExtendedComponent extends BaseComponent {
				@property({ in: 'parameters', type: Number }) level?: number
			}

			@component('lit-test-property-in-sibling')
			class SiblingComponent extends BaseComponent {
				level = 1
			}

			@component('lit-test-property-in-redeclared')
			class RedeclaredComponent extends BaseComponent {
				@property({ in: 'parameters', reflect: true }) override keyword = 'default'
			}

			@component('lit-test-property-in-moved')
			class MovedComponent extends BaseComponent {
				@property({ in: 'otherParameters' }) override keyword?: string
			}

			@component('lit-test-property-in-detached')
			class DetachedComponent extends BaseComponent {
				@property() override keyword?: string
			}

			describe('with properties of a subclass in the container of its base class', () => {
				const fixture = new ComponentTestFixture(() => new ExtendedComponent())

				it('should keep them together', async () => {
					fixture.component.keyword = 'a'
					fixture.component.level = 2
					await fixture.updateComplete

					expect(fixture.component.parameters).toEqual({ keyword: 'a', level: 2 })
					expect(fixture.component.updates.at(-1)).toEqual(changes(['parameters', undefined], ['keyword', undefined], ['level', undefined]))
				})

				it('should leave another subclass alone', async () => {
					const sibling = new SiblingComponent()
					document.body.append(sibling)
					await sibling.updateComplete

					sibling.parameters = { level: 2 }
					await sibling.updateComplete

					expect(sibling.level).toBe(1)
					expect(sibling.updates.at(-1)).toEqual(changes(['parameters', undefined]))
					sibling.remove()
				})
			})

			describe('redeclared in the same container', () => {
				const fixture = new ComponentTestFixture(() => new RedeclaredComponent())

				it('should apply the options of the subclass', () => {
					expect(fixture.component.parameters).toEqual({ keyword: 'default' })
					expect(fixture.component.getAttribute('keyword')).toBe('default')
				})

				it('should count as changed once when the container is assigned', async () => {
					fixture.component.parameters = { keyword: 'a' }
					await fixture.updateComplete

					expect(fixture.component.updates.at(-1)).toEqual(changes(['parameters', { keyword: 'default' }], ['keyword', 'default']))
					expect(fixture.component.updates.length).toBe(2)
					expect(fixture.component.getAttribute('keyword')).toBe('a')
				})
			})

			describe('redeclared in another container', () => {
				const fixture = new ComponentTestFixture(() => new MovedComponent())

				it('should read and write the container of the subclass', () => {
					fixture.component.parameters = { keyword: 'a' }
					expect(fixture.component.keyword).toBeUndefined()

					fixture.component.keyword = 'b'
					expect(fixture.component.otherParameters).toEqual({ keyword: 'b' })
					expect(fixture.component.parameters).toEqual({ keyword: 'a' })
				})

				it('should only count as changed with the container of the subclass', async () => {
					fixture.component.otherParameters = { keyword: 'a' }
					await fixture.updateComplete
					expect(fixture.component.updates.at(-1)).toEqual(changes(['otherParameters', undefined], ['keyword', undefined]))

					fixture.component.parameters = { keyword: 'b' }
					await fixture.updateComplete
					expect(fixture.component.updates.at(-1)).toEqual(changes(['parameters', undefined]))
				})
			})

			describe('redeclared without a container', () => {
				const fixture = new ComponentTestFixture(() => new DetachedComponent())

				it('should keep its own value', () => {
					fixture.component.keyword = 'a'
					expect(fixture.component.parameters).toBeUndefined()

					fixture.component.parameters = { keyword: 'b' }
					expect(fixture.component.keyword).toBe('a')
				})

				it('should not count as changed with the container of the base class', async () => {
					fixture.component.keyword = 'a'
					await fixture.updateComplete

					fixture.component.parameters = { keyword: 'b' }
					await fixture.updateComplete

					expect(fixture.component.updates.at(-1)).toEqual(changes(['parameters', undefined]))
				})
			})
		})

		describe('with two containers on an element', () => {
			@component('lit-test-property-in-two-containers')
			class TwoContainersComponent extends RecordingComponent {
				@property({ type: Object }) parameters?: SearchParameters
				@state() dataGridParameters?: { readonly keyword?: string, readonly level?: number }
				@property({ in: 'parameters' }) keyword?: string
				@property({ in: 'dataGridParameters', type: Number }) level?: number
			}

			const fixture = new ComponentTestFixture(() => new TwoContainersComponent())

			it('should write each property to its own container', () => {
				fixture.component.keyword = 'a'
				fixture.component.setAttribute('level', '3')

				expect(fixture.component.parameters).toEqual({ keyword: 'a' })
				expect(fixture.component.dataGridParameters).toEqual({ level: 3 })
			})

			it('should only count as changed with its own container, which can be a state', async () => {
				fixture.component.parameters = { level: 1 }
				fixture.component.dataGridParameters = { keyword: 'a', level: 2 }
				await fixture.updateComplete

				expect(fixture.component.keyword).toBeUndefined()
				expect(fixture.component.level).toBe(2)
				expect(fixture.component.updates.at(-1)).toEqual(changes(['parameters', undefined], ['dataGridParameters', undefined], ['level', undefined]))
			})
		})

		describe('in a container which is in a container', () => {
			type Filter = { readonly keyword?: string, readonly level?: number }

			@component('lit-test-property-in-nested')
			class NestedComponent extends RecordingComponent {
				@property({ type: Object }) parameters?: { readonly filter?: Filter, readonly page?: number }
				@property({ in: 'parameters', type: Object }) filter?: Filter
				@property({ in: 'filter', reflect: true }) keyword?: string
			}

			const fixture = new ComponentTestFixture(() => new NestedComponent())

			it('should read through both', () => {
				fixture.component.parameters = { filter: { keyword: 'a' } }

				expect(fixture.component.keyword).toBe('a')
			})

			it('should write by replacing both, without mutating either', () => {
				const filter = Object.freeze({ keyword: 'a', level: 2 })
				const parameters = Object.freeze({ filter, page: 1 })
				fixture.component.parameters = parameters

				fixture.component.keyword = 'b'

				expect(fixture.component.parameters).toEqual({ filter: { keyword: 'b', level: 2 }, page: 1 })
				expect(parameters).toEqual({ filter: { keyword: 'a', level: 2 }, page: 1 })
			})

			it('should create both when absent', () => {
				fixture.component.keyword = 'a'

				expect(fixture.component.parameters).toEqual({ filter: { keyword: 'a' } })
			})

			it('should count as changed when the outer container is assigned', async () => {
				const filter = { keyword: 'a' }
				fixture.component.parameters = { filter }
				await fixture.updateComplete

				fixture.component.parameters = { filter: { keyword: 'b' } }
				await fixture.updateComplete

				expect(fixture.component.updates.at(-1)).toEqual(changes(['parameters', { filter }], ['filter', filter], ['keyword', 'a']))
				expect(fixture.component.getAttribute('keyword')).toBe('b')
			})
		})

		describe('in a container which is not reactive', () => {
			@component('lit-test-property-in-plain-container')
			class PlainContainerComponent extends RecordingComponent {
				parameters?: SearchParameters
				@property({ in: 'parameters' }) keyword?: string
			}

			const fixture = new ComponentTestFixture(() => new PlainContainerComponent())

			it('should update when written', async () => {
				fixture.component.keyword = 'a'
				await fixture.updateComplete

				expect(fixture.component.parameters).toEqual({ keyword: 'a' })
				expect(fixture.component.updates.at(-1)).toEqual(changes(['keyword', undefined]))
			})
		})

		describe('bound', () => {
			@component('lit-test-property-in-bindable')
			class BindableComponent extends Component {
				@event() readonly search!: EventDispatcher<string>
				@property({ type: Object }) parameters?: SearchParameters
				@property({ in: 'parameters', bindingDefault: true, event: 'search' }) keyword?: string
			}

			@component('lit-test-property-in-binder')
			class BinderComponent extends Component {
				@query('lit-test-property-in-bindable') readonly bindable!: BindableComponent
				@state() value = 'a'

				protected override get template() {
					return html`<lit-test-property-in-bindable ${bind(this, 'value')}></lit-test-property-in-bindable>`
				}
			}

			const fixture = new ComponentTestFixture(() => new BinderComponent())

			it('should associate the event', () => {
				expect(getAssociatedEvent(fixture.component.bindable, 'keyword')).toBe('search')
			})

			it('should take the source of a binding to the default property into the container', async () => {
				expect(fixture.component.bindable.parameters).toEqual({ keyword: 'a' })

				fixture.component.value = 'b'
				await fixture.updateComplete

				expect(fixture.component.bindable.parameters).toEqual({ keyword: 'b' })
			})

			it('should update the source of the binding when its event is dispatched', () => {
				fixture.component.bindable.search.dispatch('c')

				expect(fixture.component.value).toBe('c')
			})
		})

		describe('on a property with an accessor of its own', () => {
			it('should throw, as the accessor would be discarded', () => {
				const declare = () => {
					class AccessorComponent extends Component {
						@property({ type: Object }) parameters?: SearchParameters

						@property({ in: 'parameters' })
						get keyword() { return '' }
						set keyword(value: string) { void value }
					}
					return AccessorComponent
				}

				expect(declare).toThrow('The property "keyword" of AccessorComponent is kept in "parameters" and cannot have an accessor of its own')
			})
		})

		describe('typing', () => {
			it('should only accept a property of the element as the container', () => {
				class TypedComponent extends Component {
					@property({ type: Object }) parameters?: SearchParameters
					// @ts-expect-error "missing" is not a property of the element
					@property({ in: 'missing' }) keyword?: string
				}

				expect(TypedComponent).toBeDefined()
			})

			it('should only accept a property whose name is a key of the container', () => {
				class TypedComponent extends Component {
					@property({ type: Object }) parameters?: SearchParameters
					// @ts-expect-error "missing" is not a key of the parameters
					@property({ in: 'parameters' }) missing?: string
				}

				expect(TypedComponent).toBeDefined()
			})
		})
	})
})
