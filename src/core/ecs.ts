/**
 * Unique numeric identifier for an entity in the ECS registry.
 * Ids are never reused, so an id kept after its entity was destroyed never
 * points at a newer entity.
 */
export type Entity = number;

/** Marker interface for component types. */
export interface Component {
    // Marker interface for component types
}

/** Query descriptor for `Registry.view()` with inclusion/exclusion filters. */
export interface QueryConfig {
    /** Component classes the entity must have. */
    with: (new (...args: any[]) => any)[];
    /** Component classes the entity must not have. */
    without?: (new (...args: any[]) => any)[];
}

/** Component linking an entity to its parent entity. */
export class Parent {
    constructor(public entity: Entity) {}
}

/** Component storing an entity's child entities. */
export class Children {
    constructor(public entities: Entity[] = []) {}
}

let nextComponentTypeId = 0;
const componentTypeIds = new Map<Function, number>();

function getComponentTypeId(cls: Function): number {
    let id = componentTypeIds.get(cls);
    if (id === undefined) {
        id = nextComponentTypeId++;
        componentTypeIds.set(cls, id);
    }
    return id;
}

type ComponentCallback = (entity: Entity, component: any) => void;

/** Most components kept per type for reuse by `obtain()`. */
const MAX_POOLED = 1024;

interface ViewKeyNode {
    next: Map<unknown, ViewKeyNode>;
    key?: string | null;
}

function splitQuery(args: any[]): {
    withClasses: (new (...args: any[]) => any)[];
    withoutClasses: Function[];
} {
    if (args[0] && typeof args[0] === "object" && "with" in args[0]) {
        const config = args[0] as QueryConfig;
        return { withClasses: config.with, withoutClasses: config.without || [] };
    }
    return { withClasses: args, withoutClasses: [] };
}

/** Canonical cache key for a query: sorted component type ids. */
function buildQueryKey(args: any[]): string | null {
    const { withClasses, withoutClasses } = splitQuery(args);
    if (withClasses.length === 0) return null;
    const withIds = withClasses.map((cls) => getComponentTypeId(cls)).sort((a, b) => a - b);
    const withoutIds = withoutClasses.map((cls) => getComponentTypeId(cls)).sort((a, b) => a - b);
    return `with:${withIds.join(",")}|without:${withoutIds.join(",")}`;
}

/**
 * Central ECS registry that manages entities, components, views, and hierarchy.
 *
 * Supports component pooling, cached archetype views, event hooks, and JSON serialization.
 */
export class Registry {
    private nextEntityId: Entity = 1;
    private readonly entities = new Set<Entity>();
    private readonly components = new Map<number, Map<Entity, any>>();
    private readonly viewCache = new Map<string, Set<Entity>>();
    private readonly viewCacheSnapshot = new Map<string, Entity[]>();
    private readonly viewCacheDirty = new Set<string>();
    private readonly viewQueries = new Map<
        string,
        { with: any[]; without?: any[] }
    >();
    private readonly componentPools = new Map<number, any[]>();
    /** view() argument lists already seen, so a repeated query builds no key. */
    private readonly viewKeys: ViewKeyNode = { next: new Map() };
    private readonly configKeys = new WeakMap<object, string | null>();

    // Event hook mappings
    private readonly addListeners = new Map<number, Set<ComponentCallback>>();
    private readonly removeListeners = new Map<
        number,
        Set<ComponentCallback>
    >();

    // Serialization mapping
    private readonly registeredTypes = new Map<
        string,
        new (...args: any[]) => any
    >();
    private readonly typeNameIds = new Map<number, string>();

    /** Create a new entity. Ids count up and are never reused. */
    createEntity(): Entity {
        const entity = this.nextEntityId++;
        this.entities.add(entity);
        return entity;
    }

    /** True while the entity exists; false once it has been destroyed. */
    isAlive(entity: Entity): boolean {
        return this.entities.has(entity);
    }

    /** Destroy an entity, removing all its components and hierarchy links. */
    destroyEntity(entity: Entity): void {
        if (!this.entities.has(entity)) return;
        this.entities.delete(entity);

        // 1. Resolve hierarchies (clean parent and children lists)
        const childrenComp = this.getComponent(entity, Children);
        if (childrenComp) {
            for (const child of childrenComp.entities) {
                this.removeComponent(child, Parent);
            }
        }
        const parentComp = this.getComponent(entity, Parent);
        if (parentComp) {
            const parent = parentComp.entity;
            const siblingComp = this.getComponent(parent, Children);
            if (siblingComp) {
                const idx = siblingComp.entities.indexOf(entity);
                if (idx !== -1) siblingComp.entities.splice(idx, 1);
            }
        }

        // 2. Clear components and trigger remove listeners
        for (const [typeId, store] of this.components.entries()) {
            if (store.has(entity)) {
                const component = store.get(entity);
                store.delete(entity);

                const listeners = this.removeListeners.get(typeId);
                if (listeners) {
                    for (const callback of listeners) {
                        callback(entity, component);
                    }
                }

                this.release(typeId, component);
            }
        }

        // 3. Remove from view caches
        for (const [queryKey, cachedEntities] of this.viewCache.entries()) {
            if (cachedEntities.delete(entity)) {
                this.viewCacheDirty.add(queryKey);
            }
        }

    }

    /**
     * Keep a removed component for `obtain()` to reuse. Only components with
     * `init()` or `reset()` are kept, since others couldn't be given new values.
     */
    private release(typeId: number, component: any): void {
        if (
            !component ||
            (typeof component.init !== "function" &&
                typeof component.reset !== "function")
        )
            return;
        let pool = this.componentPools.get(typeId);
        if (!pool) {
            pool = [];
            this.componentPools.set(typeId, pool);
        }
        if (pool.length < MAX_POOLED) pool.push(component);
    }

    /** Attach a component instance to an entity, triggering onAdded listeners. */
    addComponent<T>(
        entity: Entity,
        componentClass: new (...args: any[]) => T,
        component: T,
    ): T {
        const typeId = getComponentTypeId(componentClass);
        let store = this.components.get(typeId);
        if (!store) {
            store = new Map<Entity, any>();
            this.components.set(typeId, store);
        }
        store.set(entity, component);
        this.updateEntityInCaches(entity);

        // Trigger onAdded event
        const listeners = this.addListeners.get(typeId);
        if (listeners) {
            for (const callback of listeners) {
                callback(entity, component);
            }
        }

        return component;
    }

    /** Retrieve a component from an entity, or undefined if not present. */
    getComponent<T>(
        entity: Entity,
        componentClass: new (...args: any[]) => T,
    ): T | undefined {
        const typeId = getComponentTypeId(componentClass);
        return this.components.get(typeId)?.get(entity);
    }

    /** Check whether an entity has a given component type. */
    hasComponent(
        entity: Entity,
        componentClass: new (...args: any[]) => any,
    ): boolean {
        const typeId = getComponentTypeId(componentClass);
        return this.components.get(typeId)?.has(entity) ?? false;
    }

    /** Remove a component from an entity, triggering onRemoved listeners and pooling the instance. */
    removeComponent(
        entity: Entity,
        componentClass: new (...args: any[]) => any,
    ): void {
        const typeId = getComponentTypeId(componentClass);
        const store = this.components.get(typeId);
        if (store && store.has(entity)) {
            const component = store.get(entity);
            store.delete(entity);

            // Trigger onRemoved event
            const listeners = this.removeListeners.get(typeId);
            if (listeners) {
                for (const callback of listeners) {
                    callback(entity, component);
                }
            }

            this.release(typeId, component);
            this.updateEntityInCaches(entity);
        }
    }

    /**
     * Register a callback invoked whenever a component of this type is added.
     * @returns Unsubscribe function.
     */
    onAdded<T>(
        componentClass: new (...args: any[]) => T,
        callback: (entity: Entity, component: T) => void,
    ): () => void {
        const typeId = getComponentTypeId(componentClass);
        let listeners = this.addListeners.get(typeId);
        if (!listeners) {
            listeners = new Set();
            this.addListeners.set(typeId, listeners);
        }
        listeners.add(callback);
        return () => {
            listeners?.delete(callback);
        };
    }

    /**
     * Register a callback invoked whenever a component of this type is removed.
     * @returns Unsubscribe function.
     */
    onRemoved<T>(
        componentClass: new (...args: any[]) => T,
        callback: (entity: Entity, component: T) => void,
    ): () => void {
        const typeId = getComponentTypeId(componentClass);
        let listeners = this.removeListeners.get(typeId);
        if (!listeners) {
            listeners = new Set();
            this.removeListeners.set(typeId, listeners);
        }
        listeners.add(callback);
        return () => {
            listeners?.delete(callback);
        };
    }

    /** Set or clear an entity's parent, updating Parent/Children components on both sides. */
    setParent(child: Entity, parent: Entity | null): void {
        const oldParentComp = this.getComponent(child, Parent);
        if (oldParentComp) {
            const oldParent = oldParentComp.entity;
            const childrenComp = this.getComponent(oldParent, Children);
            if (childrenComp) {
                const idx = childrenComp.entities.indexOf(child);
                if (idx !== -1) childrenComp.entities.splice(idx, 1);
            }
            this.removeComponent(child, Parent);
        }

        if (parent === null) return;

        this.addComponent(child, Parent, this.obtain(Parent, parent));
        let childrenComp = this.getComponent(parent, Children);
        if (!childrenComp) {
            childrenComp = this.addComponent(
                parent,
                Children,
                this.obtain(Children, []),
            );
        }
        if (!childrenComp.entities.includes(child)) {
            childrenComp.entities.push(child);
        }
    }

    /** Register a component class for serialization under the given name. */
    registerComponentType(
        name: string,
        constructor: new (...args: any[]) => any,
    ): void {
        this.registeredTypes.set(name, constructor);
        const typeId = getComponentTypeId(constructor);
        this.typeNameIds.set(typeId, name);
    }

    /** Serialize all entities and registered components to a JSON string. */
    serialize(): string {
        const data: {
            entities: Entity[];
            components: Record<string, Record<Entity, any>>;
        } = {
            entities: Array.from(this.entities),
            components: {},
        };

        for (const [typeId, store] of this.components.entries()) {
            const typeName = this.typeNameIds.get(typeId);
            if (!typeName) continue;

            const storeData: Record<Entity, any> = {};
            for (const [entity, component] of store.entries()) {
                const serializedComponent: Record<string, any> = {};
                for (const key of Object.keys(component)) {
                    const val = (component as any)[key];
                    if (typeof val !== "function") {
                        serializedComponent[key] = val;
                    }
                }
                storeData[entity] = serializedComponent;
            }
            data.components[typeName] = storeData;
        }

        return JSON.stringify(data);
    }

    /** Clear the registry and restore state from a JSON string produced by `serialize()`. */
    deserialize(json: string): void {
        this.clear();
        const data = JSON.parse(json);

        for (const entity of data.entities) {
            this.entities.add(entity);
            if (entity >= this.nextEntityId) {
                this.nextEntityId = entity + 1;
            }
        }

        for (const [typeName, storeData] of Object.entries(data.components)) {
            const constructor = this.registeredTypes.get(typeName);
            if (!constructor) continue;

            for (const [entityStr, compData] of Object.entries(
                storeData as Record<string, any>,
            )) {
                const entity = parseInt(entityStr, 10);
                const instance = this.obtain(constructor);
                Object.assign(instance as any, compData);
                this.addComponent(entity, constructor, instance);
            }
        }
    }

    private updateEntityInCaches(entity: Entity): void {
        for (const [queryKey, config] of this.viewQueries.entries()) {
            let match = true;
            for (const cls of config.with) {
                if (!this.hasComponent(entity, cls)) {
                    match = false;
                    break;
                }
            }
            if (match && config.without) {
                for (const cls of config.without) {
                    if (this.hasComponent(entity, cls)) {
                        match = false;
                        break;
                    }
                }
            }

            const cached = this.viewCache.get(queryKey)!;
            if (match) {
                cached.add(entity);
            } else {
                cached.delete(entity);
            }
            this.viewCacheDirty.add(queryKey);
        }
    }

    /**
     * Query entities matching a set of component types. Results are cached.
     *
     * Accepts either component classes as rest args, or a `QueryConfig` with `with`/`without` arrays.
     */
    view<T extends any[]>(
        ...componentClasses: { [K in keyof T]: new (...args: any[]) => T[K] }
    ): Entity[];
    view(config: QueryConfig): Entity[];
    view(...args: any[]): Entity[] {
        if (args.length === 0) return [];

        const queryKey = this.queryKeyFor(args);
        if (queryKey === null) return [];

        let cached = this.viewCache.get(queryKey);
        if (cached !== undefined) {
            // Return cached snapshot if clean, rebuild if dirty
            if (this.viewCacheDirty.has(queryKey)) {
                const arr = [...cached];
                this.viewCacheSnapshot.set(queryKey, arr);
                this.viewCacheDirty.delete(queryKey);
                return arr;
            }
            return this.viewCacheSnapshot.get(queryKey)!;
        }

        // First query: build Set and snapshot
        const { withClasses, withoutClasses } = splitQuery(args);
        cached = new Set<Entity>();
        this.viewCache.set(queryKey, cached);
        this.viewQueries.set(queryKey, {
            with: withClasses,
            without: withoutClasses,
        });

        // Walk the smallest store and check the rest of the components.
        let firstStore: Map<Entity, any> | undefined;
        for (const cls of withClasses) {
            const store = this.components.get(getComponentTypeId(cls));
            if (!store || store.size === 0) {
                firstStore = undefined;
                break;
            }
            if (!firstStore || store.size < firstStore.size) firstStore = store;
        }
        if (firstStore) {
            for (const entity of firstStore.keys()) {
                let match = true;
                for (let i = 0; i < withClasses.length; i++) {
                    if (!this.hasComponent(entity, withClasses[i])) {
                        match = false;
                        break;
                    }
                }
                if (match) {
                    for (const cls of withoutClasses) {
                        if (this.hasComponent(entity, cls as any)) {
                            match = false;
                            break;
                        }
                    }
                }
                if (match) {
                    cached.add(entity);
                }
            }
        }

        const snapshot = [...cached];
        this.viewCacheSnapshot.set(queryKey, snapshot);
        return snapshot;
    }

    /** Key for a view() call, found without allocating once the call was seen before. */
    private queryKeyFor(args: any[]): string | null {
        const first = args[0];
        if (first && typeof first === "object" && "with" in first) {
            let key = this.configKeys.get(first);
            if (key === undefined) {
                key = buildQueryKey(args);
                if (key !== null) this.configKeys.set(first, key);
            }
            return key;
        }
        let node = this.viewKeys;
        for (let i = 0; i < args.length; i++) {
            let next = node.next.get(args[i]);
            if (!next) {
                next = { next: new Map() };
                node.next.set(args[i], next);
            }
            node = next;
        }
        if (node.key === undefined) node.key = buildQueryKey(args);
        return node.key;
    }

    /**
     * Get a pooled component instance, or create a new one.
     *
     * Reused instances have their `init()` or `reset()` method called with the provided args.
     */
    obtain<T>(componentClass: new (...args: any[]) => T, ...args: any[]): T {
        const typeId = getComponentTypeId(componentClass);
        let pool = this.componentPools.get(typeId);
        if (!pool) {
            pool = [];
            this.componentPools.set(typeId, pool);
        }
        if (pool.length > 0) {
            const instance = pool.pop()!;
            if (typeof (instance as any).init === "function") {
                (instance as any).init(...args);
            } else if (typeof (instance as any).reset === "function") {
                (instance as any).reset(...args);
            }
            return instance;
        }
        return new componentClass(...args);
    }

    /** Remove all entities, components, caches, pools, and listeners. */
    clear(): void {
        this.entities.clear();
        this.components.clear();
        this.viewCache.clear();
        this.viewCacheSnapshot.clear();
        this.viewCacheDirty.clear();
        this.viewQueries.clear();
        this.componentPools.clear();
        this.addListeners.clear();
        this.removeListeners.clear();
        this.nextEntityId = 1;
    }
}
