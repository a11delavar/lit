import './index.js'

describe('BidirectionalMap', () => {
	const sampleMap = new BidirectionalMap<string, string>([
		['key1', 'value1'],
		['key2', 'value2'],
	])

	describe('constructor', () => {
		it('should create a map', () => {
			expect(sampleMap.get('key1')).toEqual('value1')
			expect(sampleMap.getKey('value1')).toEqual('key1')
			expect(sampleMap.get('key2')).toEqual('value2')
			expect(sampleMap.getKey('value2')).toEqual('key2')
		})
	})

	describe('Symbol.toStringTag', () => {
		it('should return correct tag', () => {
			expect(sampleMap[Symbol.toStringTag]).toEqual('BidirectionalMap')
			expect(sampleMap.toString()).toEqual('[object BidirectionalMap]')
		})
	})

	describe('keys', () => {
		it('should iterate over keys', () => {
			const keys = [...sampleMap.keys()]
			expect(keys).toEqual(['key1', 'key2'])
		})
	})

	describe('values', () => {
		it('should iterate over values', () => {
			const values = [...sampleMap.values()]
			expect(values).toEqual(['value1', 'value2'])
		})
	})

	describe('entries', () => {
		it('should iterate over key-value pairs', () => {
			const entries = [...sampleMap.entries()]
			expect(entries).toEqual([['key1', 'value1'], ['key2', 'value2']])
		})

		it('should iterate using Symbol.iterator', () => {
			const entries = [...sampleMap]
			expect(entries).toEqual([['key1', 'value1'], ['key2', 'value2']])
		})
	})

	describe('forEach', () => {
		it('should iterate over key-value pairs', () => {
			const entries = new Array<[string, string]>()
			sampleMap.forEach((value, key) => entries.push([key, value]))
			expect(entries).toEqual([['key1', 'value1'], ['key2', 'value2']])
		})

		it('should pass the map itself and the given this', () => {
			const self = {}
			sampleMap.forEach(function (this: unknown, _value, _key, map) {
				expect(this).toBe(self)
				expect(map).toBe(sampleMap)
			}, self)
		})
	})

	describe('set', () => {
		it('should add key-value pairs', () => {
			const map = new BidirectionalMap<string, string>()
			map.set('key1', 'value1')
			expect(map.get('key1')).toEqual('value1')
			expect(map.getKey('value1')).toEqual('key1')
		})

		it('should update value for existing key', () => {
			const map = new BidirectionalMap<string, string>()
			map.set('key1', 'value1')
			map.set('key1', 'value2')
			expect(map.get('key1')).toEqual('value2')
			expect(map.getKey('value1')).toBeUndefined()
			expect(map.getKey('value2')).toEqual('key1')
		})

		it('should keep the position of an updated key', () => {
			const map = new BidirectionalMap([['key1', 'value1'], ['key2', 'value2']])
			map.set('key1', 'value3')
			expect([...map.keys()]).toEqual(['key1', 'key2'])
		})

		it('should reject a duplicate value without inserting the new key', () => {
			const map = new BidirectionalMap([[0, 'x']])
			expect(() => map.set(1, 'x')).toThrow('BidirectionalMap: value is not unique')
			expect(map.size).toBe(1)
			expect(map.has(1)).toBe(false)
			expect(map.get(0)).toBe('x')
			expect(map.getKey('x')).toBe(0)
		})

		it('should preserve both entries when an update is rejected', () => {
			const map = new BidirectionalMap([[0, 'x'], [1, 'y']])
			expect(() => map.set(0, 'y')).toThrow()
			expect([...map]).toEqual([[0, 'x'], [1, 'y']])
			expect(map.getKey('x')).toBe(0)
			expect(map.getKey('y')).toBe(1)
		})

		it('should allow setting the same pair again for NaN and signed zero keys', () => {
			const map = new BidirectionalMap([[NaN, 'x'], [0, 'y']])
			expect(map.set(NaN, 'x')).toBe(map)
			expect([...map.keys()]).toEqual([NaN, 0])
			expect(map.set(-0, 'y')).toBe(map)
			expect([...map.keys()]).toEqual([NaN, 0])
		})

		it('should keep an undefined value when inserting another entry', () => {
			const map = new BidirectionalMap<number, string | undefined>()
			map.set(0, undefined).set(1, 'y')
			expect(map.getKey(undefined)).toBe(0)
			expect(() => map.set(1, undefined)).toThrow()
			expect(map.get(1)).toBe('y')
		})
	})

	describe('delete', () => {
		it('should delete key-value pairs', () => {
			const map = new BidirectionalMap<string, string>()
			map.set('key1', 'value1')
			map.delete('key1')
			expect(map.get('key1')).toBeUndefined()
			expect(map.getKey('value1')).toBeUndefined()
		})

		it('should return false when key does not exist', () => {
			const map = new BidirectionalMap<string, string>()
			expect(map.delete('key1')).toBe(false)
		})

		it('should keep an undefined value when key does not exist', () => {
			const map = new BidirectionalMap<number, string | undefined>([[0, undefined]])
			expect(map.delete(1)).toBe(false)
			expect(map.getKey(undefined)).toBe(0)
		})
	})

	describe('deleteValue', () => {
		it('should delete value-key pairs', () => {
			const map = new BidirectionalMap<string, string>()
			map.set('key1', 'value1')
			map.deleteValue('value1')
			expect(map.get('key1')).toBeUndefined()
			expect(map.getKey('value1')).toBeUndefined()
		})

		it('should return false when value does not exist', () => {
			const map = new BidirectionalMap<string, string>()
			expect(map.deleteValue('value1')).toBe(false)
		})

		it('should keep an undefined key when value does not exist', () => {
			const map = new BidirectionalMap<string | undefined, string>([[undefined, 'value1']])
			expect(map.deleteValue('value2')).toBe(false)
			expect(map.get(undefined)).toBe('value1')
		})
	})

	describe('clear', () => {
		it('should clear the map', () => {
			const map = new BidirectionalMap<string, string>()
			map.set('key1', 'value1')
			map.set('key2', 'value2')
			map.clear()
			expect(map.size).toEqual(0)
		})
	})

	describe('size', () => {
		it('should return correct size', () => {
			const map = new BidirectionalMap<string, string>()
			map.set('key1', 'value1')
			map.set('key2', 'value2')
			expect(map.size).toEqual(2)
		})
	})

	describe('has', () => {
		it('should check if a key exists', () => {
			const map = new BidirectionalMap<string, string>()
			map.set('key1', 'value1')
			expect(map.has('key1')).toBe(true)
			expect(map.has('key2')).toBe(false)
		})
	})

	describe('hasValue', () => {
		it('should check if a value exists', () => {
			const map = new BidirectionalMap<string, string>()
			map.set('key1', 'value1')
			expect(map.hasValue('value1')).toBe(true)
			expect(map.hasValue('value2')).toBe(false)
		})
	})
})
