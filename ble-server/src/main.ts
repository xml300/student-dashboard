import { BluetoothManager } from "./modules/BluetoothManager";
import { getConfiguration, updateConfiguration } from "./modules/helper";
import fs from "fs";
import readline from "readline/promises";
import { stdin, stdout } from "process";

async function sleep(ms: number) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

const rl = readline.createInterface({ input: stdin, output: stdout });

const ROUTE = "http://localhost:4000";

console.log("Bluetooth Manager Service Client")
console.log("This program communicates with the server to manage Bluetooth devices.")

if (!fs.existsSync('config/configuration.txt')) {
    const username = (await rl.question("Enter your username: ")).trim();
    const systemName = (await rl.question("Enter your system's name: ")).trim();
    const deviceName = (await rl.question("Enter your device name: ")).trim();
    let secretKey = null;
    let deviceUUID = null;
    console.log(`Welcome, ${username}! Managing device: ${deviceName}`)
    console.log("Note: Internet connectivity is required for this service to function.")
    await rl.question("Press Enter to continue...")


    while (true) {
        try {
            console.log("Fetching initial data from server...");
            const apiResponse = await fetch(`${ROUTE}/api/v1/admin/devices`, { method: "POST", body: JSON.stringify({ username: username }) });
            if (!apiResponse.ok) {
                throw new Error("API Errror");
            }
            const data = await apiResponse.json()
            secretKey = data.data.deviceId ||  "N/A";
            deviceUUID = data.data.uuid || "N/A";
            console.log(`SECRET_KEY: ${secretKey}`)
            console.log(`Device UUID: ${deviceUUID}`)
            break;
        } catch (e) {
            console.log(`Error fetching data from API: ${e}`)
            await rl.question("Check your connection and press Enter to retry...")
        }
    }
    updateConfiguration("SYSTEM_NAME", systemName)
    updateConfiguration("USER_NAME", username)
    updateConfiguration("SERVER_NAME", deviceName)
    updateConfiguration("SECRET_KEY", secretKey)
    updateConfiguration("DEVICE_UUID", deviceUUID)
}

const config = getConfiguration()
console.log(`Welcome, ${config['USER_NAME'].trim()}! Managing device: ${config['SERVER_NAME'].trim()}`);
console.log("Polling for device messages...")

const bluetoothManager = new BluetoothManager()
async function main() {
    const deviceUUID = config['DEVICE_UUID'].trim()
    bluetoothManager.start()
    while (true) {
        const content = await fetch(`${ROUTE}/api/device-messages/${deviceUUID}`).then(res => res.json());
        const messages = content.messages;
        const responses = [];
        for (const mess of messages) {
            const [message, data] = mess.split(":");
            let response = null;
            if (message == "ping") {
                response = { "message": "ping" }
            } else if (message == "restart") {
                bluetoothManager.restart()
                response = { "message": "Bluetooth Manager restart initiated." }
            } else if (message == "rename") {
                if (data != "") {
                    bluetoothManager.rename(data)
                    updateConfiguration("SERVER_NAME", data)
                    response = { "message": `Successfully requested rename from  to '${data}'.` }
                } else {
                    response = { "message": "Error: 'oldName' and 'newName' are required." }
                }
            } else if (message == "stop") {
                bluetoothManager.stop()
                response = { "message": "Bluetooth Manager stop initiated." }
            } else if (message == "start") {
                bluetoothManager.start()
                response = { "message": "Bluetooth Manager start initiated." }
                responses.push(response)
            }
        }
        await fetch(`${ROUTE}/api/device-responses/${deviceUUID}`, { method: "POST", body: JSON.stringify({ "response": responses }) })
        await sleep(10 * 1000);
    }
}

async function cleanupFunction() {
    console.log("Program is stopping. Performing cleanup...")
    bluetoothManager.stop()
    await sleep(1)
    console.log("Cleanup complete.")
}

try {
    await main()
} catch (e) {
    console.log("Closing the program");
} finally {
    await cleanupFunction()
}