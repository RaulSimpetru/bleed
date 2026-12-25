# macOS, Windows, Linux and Android

## Test results

| | Real radio | Simulated device |
|---|---|---|
| macOS 27 | Find, connect, read, write, refused write, stream, signal, disconnect, lost connection, new pairing. A phone was the device | Everything |
| Windows 11 | Everything except `pair`, `unpair`, `read_where` and Bluetooth off. A Mac was the device | Nothing |
| Linux | Nothing | Everything except `read_where`, with the real BlueZ 5.82 and a virtual controller |
| Android 17 | The same as on macOS, except a new pairing. One phone, with a Mac as the device. A Mac refuses a new pairing, so `pair` ran only with a Mac that was already paired | Connect, read, write, stream, `pair`, lost connection, Bluetooth off and on. This was the Android 17 emulator, which has the real Bluetooth system and a virtual radio |

The code for Android 12 and earlier ran only on desktop Java, with replacements for the Android classes.

### Lost packets on Android

- On the emulator, packets were lost when all CPU cores were busy. In one session, each run lost 35 to 129 of approximately 2,200 packets. In a different session, each run lost 74 to 1,420.
- The log of Android shows that Android discarded damaged data from the virtual radio. The program received all packets that Android gave to the app.
- With a faster stream on the same emulator, btleplug lost approximately the same number of packets.
- When the emulator was not busy, no packets were lost.
- A real phone received all 5,579 packets of a test. The phone was not busy during this test.

## Limits

- bleed cannot do a passive scan. It cannot select one of several Bluetooth adapters.
- On Linux, bleed does not have `AcquireNotify`. Its scan filters accept only services.
- On macOS, the library keeps each device that it finds in memory until the program ends.
- bleed cannot make your computer act as a Bluetooth device. bleak also cannot do this.

## Differences between the systems

### All systems

- **`id`** is the Bluetooth address on Windows, Linux and Android. On macOS, it is an identifier that only this Mac uses.

### Windows

- If a program ends without `disconnect`, Windows refuses access to its open services for approximately 10 s. `connect` waits up to 12 s for this access. If a service stays closed, its `denied` field is set.

### Linux

- If a program ends without `disconnect`, Linux keeps the device connected. A connected device does not advertise. Thus a scan also gives you connected devices, without a signal value. A scan with bleak does not.
- `disconnect` takes 2 s, because BlueZ waits for that time.
- `pair` works without a desktop. If the pairing does not need a code, the library answers the question from BlueZ. bleak 3.1.0 fails here with `AuthenticationFailed`.
- If you read a characteristic that you subscribed to, the value also arrives as a `Notified` event. bleak does the same.

### Android

- An app can start five scans in 30 s. The next scan fails, and the error tells you how long to wait. Without this check, older Android versions find no devices and give no error.
- When a device pairs, Android can show a question to the user.
- Android does not give the handles of descriptors. The library counts them from the handle of the characteristic. bleak does the same.

## In an Android app

1. Copy [`java/blood/bleed/Ble.java`](../java/blood/bleed/Ble.java) into the app. If you minify the app, keep this class: `-keep class blood.bleed.Ble { *; }`.
2. Ask the user for `BLUETOOTH_SCAN` and `BLUETOOTH_CONNECT`. Before Android 12, ask for `ACCESS_FINE_LOCATION`. Without these permissions, `open` fails with `NotAllowed`.
3. Set `blood.bleed.Ble.context = getApplicationContext()`.
4. Build the Blood library with `blood build PKG --target android-arm64 --emit cdylib -o libNAME.so`, and load it.
5. Call the library from your own thread, not from the main thread.

Blood builds for Android 9 and later on 64-bit ARM.

## Tests

`blood test` checks the parts that do not use Bluetooth. The tests with devices are not in this repository. They are in the app that we wrote this library for.

- **macOS**: One test calls all functions of the library. A simulated device replaces Core Bluetooth. A second test runs over real radio, with an Android phone as the device.
- **Windows**: The test runs over real radio, with a Mac as the device.
- **Linux**: The test runs in a container with a small Debian system, the real BlueZ and a virtual controller. The integration tests of bleak pass in the same type of system.
- **Android**: The test app runs on a phone over real radio, with a Mac as the device. It also runs on the emulator, with a simulated device on the virtual radio. We tested `pair`, a lost connection and Bluetooth off by hand on the emulator. The app also runs on desktop Java, with replacements for the Android classes. That test shows only that the parts work together. It does not show what a phone does.
