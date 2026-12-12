// A small typed entity-component store: an entity is a number, each component kind a map from entity
// to its data. The board has a couple of hundred entities, so plain maps and scans are fast enough.
export type Entity = number;

export class World<C extends object>{
	private next = 1;
	private stores = new Map<keyof C, Map<Entity, unknown>>();

	spawn(components: Partial<C> = {}): Entity{
		const e = this.next++;
		for(const k of Object.keys(components) as (keyof C)[]){this.set(e, k, components[k] as C[typeof k]);}
		return e;
	}

	despawn(e: Entity): void{
		for(const store of this.stores.values()){store.delete(e);}
	}

	set<K extends keyof C>(e: Entity, kind: K, value: C[K]): void{
		let store = this.stores.get(kind);
		if(!store){this.stores.set(kind, store = new Map());}
		store.set(e, value);
	}

	get<K extends keyof C>(e: Entity, kind: K): C[K] | undefined{
		return this.stores.get(kind)?.get(e) as C[K] | undefined;
	}

	has(e: Entity, kind: keyof C): boolean{
		return this.stores.get(kind)?.has(e) ?? false;
	}

	remove(e: Entity, kind: keyof C): void{
		this.stores.get(kind)?.delete(e);
	}

	// every entity with all these components, in the order they were spawned
	query(...kinds: (keyof C)[]): Entity[]{
		const [first, ...rest] = kinds.map((k) => this.stores.get(k));
		if(!first || rest.some((s) => !s)){return [];}
		return [...first.keys()].filter((e) => rest.every((s) => s!.has(e))).sort((a, b) => a - b);
	}
}
