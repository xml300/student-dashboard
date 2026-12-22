import fs from "fs";

export function getConfiguration(): Record<string, string>{
    if(!fs.existsSync("config/configuration.txt")){
        return {};
    }
    const content = fs.readFileSync("config/configuration.txt").toString();
    const config = content.split("\n").reduce((acc, line) => {
        const [key, val] = line.split("=");
        return {...acc, [key]: val}
    }, {});
    return config
}

export function updateConfiguration(key: string, value: string){
    const config = getConfiguration();
    config[key] = value;
    const data = Object.entries(config).map((line)=> {return line[0] + "=" + String(line[1]).trim()}).join("\n");
    fs.writeFileSync("config/configuration.txt", data)
}

export interface VirtualThreadOptions<
    TArgs extends unknown[] = unknown[],
    TResult = unknown,
> {
    target?: (...args: TArgs) => Promise<TResult> | TResult;
    args?: TArgs;
    name?: string;
}

export class VirtualThread<
    TArgs extends unknown[] = unknown[],
    TResult = unknown,
> {
    private static nextId = 1;

    public name: string;
    public ident: number | null = null;

    private readonly target?: (...args: TArgs) => Promise<TResult> | TResult;
    private readonly args: TArgs;
    private started = false;
    private alive = false;
    private promise: Promise<TResult | undefined> | null = null;
    private _result: TResult | undefined = undefined;
    private _error: unknown = null;

    constructor(
        target: (...args: TArgs) => Promise<TResult> | TResult,
        args?: TArgs,
        name?: string
    );
    constructor(options?: VirtualThreadOptions<TArgs, TResult>);
    constructor(
        targetOrOptions?:
            | ((...args: TArgs) => Promise<TResult> | TResult)
            | VirtualThreadOptions<TArgs, TResult>,
        args?: TArgs,
        name?: string
    ) {
        const id = VirtualThread.nextId++;

        if (typeof targetOrOptions === "function") {
            this.target = targetOrOptions;
            this.args = (args ?? []) as TArgs;
            this.name = name ?? `VirtualThread-${id}`;
        } else {
            this.target = targetOrOptions?.target;
            this.args = (targetOrOptions?.args ?? []) as TArgs;
            this.name = targetOrOptions?.name ?? `VirtualThread-${id}`;
        }
    }

    /**
     * Method representing the thread's activity.
     * Can be overridden in subclasses, or delegates to the `target` function.
     */
    async run(): Promise<TResult | undefined> {
        if (this.target) {
            return await this.target(...this.args);
        }
        return undefined;
    }

    /**
     * Start the thread's activity asynchronously on the microtask queue.
     * Mirrors Python's `threading.Thread.start()` (returns immediately; cannot be called twice).
     */
    start(): void {
        if (this.started) {
            throw new Error("threads can only be started once");
        }

        this.started = true;
        this.alive = true;
        this.ident = VirtualThread.nextId++;

        this.promise = Promise.resolve()
            .then(() => this.run())
            .then((res) => {
                this._result = res;
                return res;
            })
            .catch((err) => {
                this._error = err;
                console.error(`Exception in thread ${this.name}:`, err);
                return undefined;
            })
            .finally(() => {
                this.alive = false;
            });
    }

    /**
     * Wait until the thread terminates, or until `timeoutMs` elapses.
     * Mirrors Python's `threading.Thread.join(timeout)`.
     */
    async join(timeoutMs?: number): Promise<void> {
        if (!this.started || !this.promise) {
            throw new Error("cannot join thread before it is started");
        }

        if (timeoutMs === undefined) {
            await this.promise;
            return;
        }

        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
            await Promise.race([
                this.promise,
                new Promise<void>((resolve) => {
                    timer = setTimeout(resolve, Math.max(0, timeoutMs));
                }),
            ]);
        } finally {
            if (timer !== undefined) {
                clearTimeout(timer);
            }
        }
    }

    /**
     * Return whether the thread is currently running.
     */
    isAlive(): boolean {
        return this.alive;
    }

    get result(): TResult | undefined {
        return this._result;
    }

    get error(): unknown {
        return this._error;
    }
}
