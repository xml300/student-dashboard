# Project Documentation

## Project Overview

This project is a Python-based application that manages a Bluetooth Low Energy (BLE) device. It communicates with a remote server to receive commands and update its status. The application is designed to run as a background service, continuously polling for messages and managing the BLE server.

## Setup Instructions

*   **Git:** Ensure Git is installed on your system to clone the repository.
*   **Python Version:** This project is developed and tested with Python 3.10.x.
1.  **Install PySetupdi:**
    ```bash
    pip install git+https://github.com/gwangyi/pysetupdi.git
    ```
2.  **Install Dependencies:**
    ```bash
    pip install -r requirements.txt
    ```

2.  **Run the Application:**
    ```bash
    python main.py
    ```
    On the first run, you will be prompted to enter your username, system's name, and device name. This information is used to register the device with the server and create a `config/configuration.txt` file.

## Configuration

The `config/configuration.txt` file stores the application's configuration. It is created automatically on the first run. The file contains the following key-value pairs:

*   `SYSTEM_NAME`: The name of the system running the application.
*   `USER_NAME`: The username provided during setup.
*   `SERVER_NAME`: The name of the device, which can be renamed via commands.
*   `SECRET_KEY`: A secret key obtained from the server for secure communication.
*   `DEVICE_UUID`: A unique identifier for the device, also obtained from the server.

## Important Project Parts

### `main.py`

This is the main entry point of the application. It handles:
*   Initial setup and device registration if `config/configuration.txt` does not exist.
*   Polling the remote server (`https://admin-m5di.vercel.app/`) for commands (e.g., `ping`, `restart`, `rename`, `stop`, `start`).
*   Executing commands by interacting with the `BluetoothManager`.
*   Sending responses back to the server.
*   Graceful shutdown and cleanup of Bluetooth services on program termination.

### `modules/BluetoothManager.py`

This module provides an interface to manage the BLE server. It uses threading to run the BLE server in a separate thread. Key functionalities include:
*   `start()`: Initializes and starts the BLE server thread.
*   `restart()`: Stops and then restarts the BLE server.
*   `rename(new_name)`: Sends a request to the BLE server to change its advertised name.
*   `stop()`: Signals the BLE server thread to terminate.
*   It uses `threading.Event` objects (`TERMINATE`, `RENAME`) to control the BLE server thread.

### `modules/BLEServer.py`

This module implements the BLE GATT (Generic Attribute Profile) server using the `bless` library. It handles:
*   Setting up the BLE server with a configurable name and service UUID.
*   Defining GATT characteristics for reading and writing.
*   `read_request()`: Handles read requests from connected BLE clients, including generating a time-sensitive token for the device UUID.
*   `write_request()`: Handles write requests from connected BLE clients.
*   Advertising the BLE service.
*   Responding to `TERMINATE` and `RENAME` signals from `BluetoothManager` to stop or change the advertised name.

### `modules/helper.py`

This module contains utility functions for managing the application's configuration file (`config/configuration.txt`):
*   `get_configuration()`: Reads the configuration from the file. If the file doesn't exist, it creates an empty one.
*   `update_configuration(config_name, updated_value)`: Updates a specific configuration value and writes the changes back to the file.
