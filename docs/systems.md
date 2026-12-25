# macOS, Windows, Linux and Android

## What has been tried

| | real radio | simulated |
|---|---|---|
| macOS 27 | finding, connecting, reading, writing, refused writes, streaming, the signal, disconnecting, a lost link and a new pairing, with a phone as the device | everything |
| Windows 11 | everything but `pair`, `unpair`, `read_where` and Bluetooth being turned off | |
| Linux | | everything but `read_where`, with the real BlueZ 5.82 and a virtual controller |
| Android 17 | the same, on one phone, with a Mac as the device; `pair` only with a Mac that was paired already, because a Mac refuses requests for a new pairing | Android 17's emulator, which has the real Bluetooth system and a virtual radio: connecting, reading, writing, streaming, `pair`, a lost link, and Bluetooth turned off and on. The code for Android before 13 only on desktop Java, with stand-ins for Android's classes |

- On the Android emulator packets went missing while every core was kept busy: 35 to 129 of about 2,200 per run in one session, 74 to 1,420 in another. Android's log shows it throwing away broken pieces from the virtual radio, and whatever it handed to the app reached the program. btleplug lost about as many of a faster stream there. With the emulator otherwise idle nothing was lost. A real phone lost none of 5,579, but it was not kept busy.
- Missing from bleak: passive scanning, choosing between several adapters, and Linux's `AcquireNotify` and scan filters other than services.
- On macOS every device seen stays in memory until the program ends.
- Acting as a peripheral is missing, as in bleak.

## Where the systems differ

- **`id`** is the Bluetooth address on Windows, Linux and Android, and this Mac's own identifier on macOS.
- **Windows** denies a program access for some 10 s to what another one, that ended without `disconnect`, had open. `connect` waits up to 12 s for it. A service that stays closed has `denied` set.
- **Linux** keeps a device connected when a program ends without `disconnect`, and a connected device does not advertise. So a scan finds connected devices too, without a signal (bleak's does not). `disconnect` takes 2 s, because BlueZ waits that long.
- **Linux**: `pair` works without a desktop, because the library answers BlueZ's question about a pairing without a code itself. bleak 3.1.0 fails there with `AuthenticationFailed`.
- **Linux**: a value that you read from a characteristic you are subscribed to also arrives as a `Notified` event, as in bleak.
- **Android** allows an app five scans in 30 s. Another one fails and says how long to wait; without this check older Androids would just find nothing.
- **Android** may show its user a question when a device pairs.
- **Android** does not tell the handles of descriptors. As in bleak, they are counted on from their characteristic's.

## In an Android app

1. Copy [`java/blood/bleed/Ble.java`](../java/blood/bleed/Ble.java) into the app. If the app is minified, keep it: `-keep class blood.bleed.Ble { *; }`.
2. Ask the user for `BLUETOOTH_SCAN` and `BLUETOOTH_CONNECT` (before Android 12: `ACCESS_FINE_LOCATION`). Without them `open` fails `NotAllowed`.
3. Set `blood.bleed.Ble.context = getApplicationContext()` and load the Blood library: `blood build PKG --target android-arm64 --emit cdylib -o libNAME.so`.
4. Call it from a thread of your own, not the main one.

Blood builds for Android 9 and later, on 64-bit ARM.

## Tests

`blood test` checks the parts without Bluetooth. The tests against devices are in the app that this library was written for, not here:

- **macOS**: every call of the library, against a simulated device put in Core Bluetooth's place; and over real radio, with an Android phone as the device.
- **Windows**: over real radio, with a Mac as the device.
- **Linux**: a small Debian with the real BlueZ and a virtual controller, in a container. bleak's own integration tests pass in the same kind of machine.
- **Android**: an app on a phone, over real radio, with a Mac as the device; and on the emulator, with a simulated device on its virtual radio; `pair`, a lost link and turning Bluetooth off were tried by hand there. The same also runs on desktop Java against stand-ins for Android's classes, which shows that the parts fit together, not what a phone does.
