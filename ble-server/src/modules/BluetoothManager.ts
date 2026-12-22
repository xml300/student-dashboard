import {BLEServer} from "./BLEServer"
import { VirtualThread } from "./helper";

async function testFun(control_flags: Record<string, number>, buffer: string[]){
    const server = new BLEServer(control_flags, buffer);
    server.run();
}

async function sleep(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

export class BluetoothManager {
    private mainThread: null | VirtualThread<[{"TERMINATE": number, "RENAME": number}, string[]], void>;
    private logs: string[];
    private dataBuffer: string[];
    private controlFlags: {"TERMINATE": number, "RENAME": number};
    
    constructor(){
        this.mainThread = null;
        this.logs = []
        this.dataBuffer = []
        this.controlFlags = {"TERMINATE": 0, "RENAME": 0}
    }

    get_logs(){
        return this.logs;
    }
    start(){
        this.mainThread = new VirtualThread(testFun, [this.controlFlags, this.dataBuffer]);
        this.mainThread.start()
    }
    async restart(){
        this.stop()
        await sleep(5 * 1000);
        this.start()
    }
    rename(newName: string){
        this.dataBuffer.push(newName);
        this.controlFlags["RENAME"] = 1;
    }
    stop(){
        this.controlFlags["TERMINATE"] = 1;
    }
}