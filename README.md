# bleed

[![The word BLEED, dripping](https://raulsimpetru.github.io/bleed/card.jpg)](https://raulsimpetru.github.io/bleed/)

**[Website, with a film and a room of devices to play with](https://raulsimpetru.github.io/bleed/)**

Bluetooth Low Energy for [Blood](https://github.com/anomalyco/blood) 0.0.22 on macOS, Windows, Linux and Android, after Python's [bleak](https://github.com/hbldh/bleak). It calls Core Bluetooth directly, speaks D-Bus to BlueZ by itself, and has one small C file for Windows, whose Bluetooth can only be reached through tables of function pointers. Android needs a C file and a Java class, because Android calls back only Java. **It has run on an Android emulator, not on a real phone yet**: see Limits.

```blood
let b = bleed.Ble.open(.None, 10 * SECOND)?
let .Some(ad) = b.find(10 * SECOND, ["1809"], |ad| ad.name == "Thermometer")? else { return }
b.connect(ad.device, 20 * SECOND)?
defer b.disconnect(ad.device)

let battery = b.read(b.characteristic(ad.device, "2A19")?, 5 * SECOND)?
b.subscribe(b.characteristic(ad.device, "2A1C")?, 5 * SECOND)?
while b.next(.None)? is .Some(event) {
    if event is .Notified { value, .. } { use(value) }
}
```

| bleak | here |
|---|---|
| `BleakScanner.discover`, `find_device_by_filter` | `discover`, `find`; or `scan`, `next`, `stop_scan` |
| `BleakClient(address)` | `device(id)`, for a device this computer has seen before; `connected` for those linked already |
| `connect`, `disconnect`, `is_connected` | the same; `connect` looks up services and descriptors too, `connect_for` only the services you name |
| `pair`, `unpair` | the same, for devices that ask for no code; `Unsupported` on macOS, which pairs by itself when a device asks; `unpair` also on Android, as in bleak |
| `services`, `get_characteristic` | `services`, `characteristic(device, uuid)`, `characteristic_at(device, handle)` |
| `read_gatt_char`, `write_gatt_char` | `read`, `write` (confirmed if the characteristic can), `write_unconfirmed` (waits for room) |
| `read_gatt_descriptor`, `write_gatt_descriptor` | `read_descriptor`, `write_descriptor` |
| `start_notify` and its callback, `stop_notify` | `subscribe`, then `Notified` events from `next`; `unsubscribe` |
| `disconnected_callback` | a `Disconnected` event from `next` |
| `mtu_size`, `max_write_without_response_size` | `mtu`, `max_write` |
| `use_cached` | `cached` |
| macOS: `get_rssi`, `notification_discriminator` | `signal` (Android too), `read_where` |
| `uuids`, `assigned_numbers` | `name_of`, `name_of_company`, `name_of_refusal` |

A call that waits for one device keeps what arrives meanwhile for `next`. A request that timed out is still answered some time later; the next one like it waits for that answer first, so it never gets the wrong one. A program with its own poll loop watches `b.fd()`, then calls `b.next(.Some(0))` until it answers `None`.

## Install

From a folder: `Dep { name: "bleed", source: .Path { path: "../bleed" }, allow_ffi: true }`. From Git, Blood also wants the clock, the sockets (D-Bus), one environment variable (`DBUS_SYSTEM_BUS_ADDRESS`) and the callbacks allowed:

```blood
Dep { name: "bleed", source: .Git { url: "https://github.com/RaulSimpetru/bleed.git", tag: "v0.6.1" }, caps: [.Clock, .Net, .Env], allow_ffi: true, allow_callbacks: [
    "ble_state", "ble_found", "ble_connected", "ble_failed", "ble_dropped", "ble_services", "ble_characteristics",
    "ble_descriptors", "ble_subscribed", "ble_written", "ble_value", "ble_signal", "ble_room", "ble_happened"] }
```

`main` then provides `std.sys.Host` and `bleed.Native`. The callbacks and C functions are called `ble_`, after the protocol.

### In an Android app

1. Copy [`java/blood/bleed/Ble.java`](java/blood/bleed/Ble.java) into the app. If the app is minified, keep it: `-keep class blood.bleed.Ble { *; }`.
2. Ask the user for `BLUETOOTH_SCAN` and `BLUETOOTH_CONNECT` (before Android 12: `ACCESS_FINE_LOCATION`). Without them `open` fails `NotAllowed`.
3. Set `blood.bleed.Ble.context = getApplicationContext()` and load the Blood library: `blood build PKG --target android-arm64 --emit cdylib -o libNAME.so`.
4. Call it from a thread of your own, not the main one.

Blood builds for Android 9 and later, on 64-bit ARM.

## Where the systems differ

- **`id`** is the Bluetooth address on Windows, Linux and Android, and this Mac's own identifier on macOS.
- **Windows** denies a program access for some 10 s to what another one, that ended without `disconnect`, had open. `connect` waits up to 12 s for it. A service that stays closed has `denied` set.
- **Linux** keeps a device connected when a program ends without `disconnect`, and a connected device does not advertise. So a scan finds connected devices too, without a signal (bleak's does not). `disconnect` takes 2 s, because BlueZ waits that long.
- **Linux**: `pair` works without a desktop, because the library answers BlueZ's question about a pairing without a code itself. bleak 3.1.0 fails there with `AuthenticationFailed`.
- **Linux**: a value that you read from a characteristic you are subscribed to also arrives as a `Notified` event, as in bleak.
- **Android** allows an app five scans in 30 s. Another one fails and says how long to wait; without this check older Androids would just find nothing.
- **Android** may show its user a question when a device pairs.
- **Android** does not tell the handles of descriptors. As in bleak, they are counted on from their characteristic's.

## Limits

- What has been tried:

  | | real radio | simulated |
  |---|---|---|
  | macOS | scanning | everything |
  | Windows 11 | everything but `pair`, `unpair`, `read_where` and Bluetooth being turned off | |
  | Linux | | everything but `read_where`, with the real BlueZ 5.82 and a virtual controller |
  | Android | nothing | Android 17's emulator, which has the real Bluetooth system and a virtual radio: connecting, reading, writing, streaming, `pair`, a lost link, and Bluetooth turned off and on. The code for Android before 13 only on desktop Java, with stand-ins for Android's classes |

- On the Android emulator packets went missing while every core was kept busy: 35 to 129 of about 2,200 per run in one session, 74 to 1,420 in another. Android's log shows it throwing away broken pieces from the virtual radio, and whatever it handed to the app reached the program. btleplug lost about as many of a faster stream there. With the emulator otherwise idle nothing was lost. Whether a busy phone loses packets is not known.
- Missing from bleak: passive scanning, choosing between several adapters, and Linux's `AcquireNotify` and scan filters other than services.
- On macOS every device seen stays in memory until the program ends.
- Acting as a peripheral is missing, as in bleak.

## Tests

`blood test` checks the parts without Bluetooth. The tests against devices are in the app that this library was written for, not here:

- **macOS**: every call of the library, against a simulated device put in Core Bluetooth's place.
- **Windows**: over real radio, with a Mac as the device.
- **Linux**: a small Debian with the real BlueZ and a virtual controller, in a container. bleak's own integration tests pass in the same kind of machine.
- **Android**: an app on the emulator, with a simulated device on its virtual radio; `pair`, a lost link and turning Bluetooth off were tried by hand there. The same also runs on desktop Java against stand-ins for Android's classes, which shows that the parts fit together, not what a phone does.

## Against Rust's btleplug

The same small program on this library and on btleplug 0.13.7: find the device, connect, subscribe, count packets, disconnect. Medians, December 2026, with version 0.4.0 (macOS repeated with 0.5.0, within a few percent except the burst's CPU, 194 against 585 and 450 ms). Neither lost a packet in these runs. Bluetooth itself takes milliseconds per packet, so a person will not notice a difference in delay.

**macOS**, 7 runs. Simulated device, no radio; CPU includes the simulation's own share, the same for both.

| | Blood | Rust | Rust, one-thread tokio |
|---|---|---|---|
| Delay per packet, one per 9 ms | 25 µs | 65 µs | 53 µs |
| CPU for 5 s, one packet per 9 ms | 56 ms | 87 ms | 74 ms |
| CPU for 40,000 packets, 8 per ms | 429 ms | 1117 ms | 912 ms |
| CPU for 100,000 packets at once | 171 ms | 529 ms | 426 ms |
| Memory | 6.2 MB | 8.1 MB | 7.7 MB |
| Program | 557 KB | 769 KB | 769 KB |

**Linux**, 5 runs. Real BlueZ, virtual controller, in an emulated computer: emulation may favour one program over another, and real hardware was not measured. BlueZ's own CPU is not in it. The slowest Blood run was cheaper than the cheapest Rust run in every row.

| CPU | Blood | Rust | Rust, one-thread tokio |
|---|---|---|---|
| 1 packet: finding and connecting | 27 ms | 129 ms | 84 ms |
| 555 packets, one per 9 ms | 201 ms | 485 ms | 371 ms |
| 4,000 packets, one per ms | 1828 ms | 3636 ms | 2862 ms |

**Windows 11**, 7 runs. Over real radio. CPU is about equal: single runs of all three programs differ by up to a factor of two, more than the medians do.

| | Blood | Rust | Rust, one-thread tokio |
|---|---|---|---|
| CPU for 555 packets, one per 9 ms | 939 M cycles | 1206 M | 1146 M |
| CPU for 4,000 packets, one per ms | 2306 M cycles | 2530 M | 2606 M |
| Memory | 15.3 MB | 19.1 MB | 18.8 MB |
| Program | 540 KB | 524 KB | 524 KB |

**Android 17**, 9 runs, with 0.5.1. An emulator on a Mac, no real phone; CPU of the app only, not of Android's Bluetooth process. The second row is close: in another session the same Rust program took 189 ms, so the difference there is no larger than that between sessions.

| | Blood | Rust | Rust, one-thread tokio |
|---|---|---|---|
| CPU for 555 packets, one per 9 ms | 71 ms (62 to 80) | 90 ms (80 to 96) | 93 ms (84 to 103) |
| CPU for 4,000 packets, one per ms | 185 ms (169 to 191) | 211 ms (199 to 240) | 211 ms (201 to 231) |
| Memory of the whole app | 16 MB | 16 to 17 MB | 16 to 17 MB |
| Library | 755 KB | 866 KB | 866 KB |

## Licence

MIT, see [`LICENSE`](LICENSE). Parts come from bleak, also MIT, © 2020 Henrik Blidh: [`LICENSE-bleak`](LICENSE-bleak).
