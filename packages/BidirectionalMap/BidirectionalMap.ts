export class BidirectionalMap<K, V> implements Map<K, V> {
	private readonly map = new Map<K, V>()
	private readonly reverseMap = new Map<V, K>()

	readonly [Symbol.toStringTag] = 'BidirectionalMap'

	constructor(...[entries]: ConstructorParameters<typeof Map<K, V>>) {
		for (const [key, value] of entries || []) {
			this.set(key, value)
		}
	}

	forEach(...[callback, thisArg]: Parameters<Map<K, V>['forEach']>) {
		this.map.forEach((value, key) => callback.call(thisArg, value, key, this))
	}

	get size() {
		return this.map.size
	}

	entries() {
		return this.map.entries()
	}

	keys() {
		return this.map.keys()
	}

	values() {
		return this.map.values()
	}

	[Symbol.iterator]() {
		return this.map[Symbol.iterator]()
	}

	has(key: K): boolean {
		return this.map.has(key)
	}

	hasValue(value: V): boolean {
		return this.reverseMap.has(value)
	}

	get(key: K): V | undefined {
		return this.map.get(key)
	}

	getKey(value: V): K | undefined {
		return this.reverseMap.get(value)
	}

	delete(key: K): boolean {
		return this.has(key) && this.reverseMap.delete(this.get(key)!) && this.map.delete(key)
	}

	deleteValue(value: V): boolean {
		return this.hasValue(value) && this.map.delete(this.getKey(value)!) && this.reverseMap.delete(value)
	}

	set(key: K, value: V): this {
		if (this.hasValue(value)) {
			const owner = this.getKey(value)
			// Map treats NaN as equal to itself and signed zeros as the same key.
			if (owner === key || Object.is(owner, key)) {
				return this
			}
			throw new Error('BidirectionalMap: value is not unique')
		}
		if (this.has(key)) {
			this.reverseMap.delete(this.get(key)!)
		}
		this.map.set(key, value)
		this.reverseMap.set(value, key)
		return this
	}

	clear() {
		this.reverseMap.clear()
		this.map.clear()
	}
}

globalThis.BidirectionalMap = BidirectionalMap

declare global {
	var BidirectionalMap: typeof import('./BidirectionalMap.js').BidirectionalMap
	type BidirectionalMap<K, V> = import('./BidirectionalMap.js').BidirectionalMap<K, V>
}
