import {getConfiguration, VirtualThread} from './helper';
import crypto from 'crypto';
import blueno from "@stoprocent/bleno";

async function sleep(ms: number) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

function base64UrlEncode(input: string) {
  return Buffer.from(input).toString('base64url');
}

function sign(value: string, secretKey: string) {
  return crypto
    .createHmac('sha256', secretKey)
    .update(value)
    .digest('base64url');
}

export async function generateToken(data: string) {
  const secretKey = getConfiguration().SECRET_KEY.trim();
  const payload = base64UrlEncode(JSON.stringify(data));
  const timestamp = base64UrlEncode(String(Math.floor(Date.now() / 1000)));
  const unsigned = `${payload}.${timestamp}`;
  const signature = sign(unsigned, secretKey);

  return `${unsigned}.${signature}`;
}

export class BLEServer {
    private controlFlags: Record<string, number>;
    private buffer: string[];
    private isAdvertising: boolean;

    constructor(control_flags: Record<string, number>, buffer: string[]){ 
        this.controlFlags = control_flags;
        this.buffer = buffer;
        this.isAdvertising = false;

    }

    private buildService(uuid: string){
        let storedValue: Buffer = Buffer.from("0", "utf-8");
        const uidCharacteristic = new blueno.Characteristic({
            uuid: "bfc0c92f-317d-4ba9-976b-cc11ce77b4ca",
            properties: ["read"],
            value: storedValue,
            onReadRequest: (_handle, offset: number, callback: (result: number, data?: Buffer) => void) => {
                callback(blueno.Characteristic.RESULT_SUCCESS, storedValue.subarray(offset))
            }
            
        });

        const service = new blueno.PrimaryService({
            uuid,
            characteristics:[uidCharacteristic]
        });
        return [service];
    }

    async start(name: string, uuids: string[]){
        await blueno.waitForPoweredOnAsync(1000);
        await blueno.startAdvertisingAsync(name, uuids);
    }

    async stop(){
        await blueno.stopAdvertisingAsync();
    }

    async run(){
        const config = getConfiguration();
        const my_service_name = config['SERVER_NAME'].trim() || "MyAttendance"
        const service_uuid = config["DEVICE_UUID"].trim() || "5c339364-c7be-4f23-b666-a8ff73a6a86a"
        await this.start(my_service_name, [service_uuid]);
        await blueno.setServicesAsync(await this.buildService(service_uuid));
        console.log(`Bluetooth: Advertising "${name}" (${service_uuid})`);

        while(this.controlFlags["TERMINATE"] === 0){
            console.log("Bluetooth:Updating")
            if(this.controlFlags["RENAME"] == 1){
                const new_name = this.buffer.at(-1);
                this.buffer.splice(0, this.buffer.length);
                await this.stop();
                await sleep(5 * 1000);
                await this.start(new_name ?? my_service_name, [service_uuid]);
                this.controlFlags["RENAME"] = 0
            }else{
                if(!this.isAdvertising) await this.start(my_service_name, [service_uuid])
            }
            await sleep(5)
        }
        await this.stop();
    }
}