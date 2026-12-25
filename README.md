<div align="center">

<a href="https://simpetru.com/bleed/"><img src="https://simpetru.com/bleed/bleed.gif" alt="The word BLEAK loses its last two letters and becomes BLEED, which drips" width="480"></a>

**Bluetooth Low Energy for Blood.**

[Website and film](https://simpetru.com/bleed/) · [Get started](#get-started) · [Examples](#examples) · [If you know bleak](docs/bleak.md)

</div>

https://github.com/user-attachments/assets/4d4ed75e-187e-4444-9e0d-9215d9dae0db

> [!WARNING]
> **bleed and Blood are new.** bleed passed tests over real radio on macOS, Windows and Android, with one computer or phone for each system. On Linux, it ran only with a simulated device. See the [test results](docs/systems.md#test-results).

bleed finds Bluetooth Low Energy devices, connects to them, and reads and writes their data. It is a version of Python's [bleak](https://github.com/hbldh/bleak) for [Blood](https://github.com/anomalyco/blood).

- The same calls work on macOS, Windows, Linux and Android.
- Each call waits for its answer. You set the maximum time.
- You do not write callbacks. `next` gives you everything that a device sends without a request.
- If a request times out, the next request of the same type waits for the old answer first. Thus it does not get the wrong answer.
- On a Mac, bleed used 429 ms of CPU time for 40,000 packets from a simulated device. Rust's btleplug used 912 ms. On Windows, the two are about equal. [All measurements](docs/speed.md)
- bleed calls Core Bluetooth and WinRT directly. On Linux, it sends D-Bus messages to BlueZ without a D-Bus library. Windows and Android each use one short C file. Android also uses one Java class.

## Get started

You must have [Blood](https://github.com/anomalyco/blood#get-started) 0.0.22. Run these commands in a terminal:

```sh
blood new hello && cd hello
blood pkg add github:RaulSimpetru/bleed@v0.6.2 --allow-ffi --caps=.Clock --caps=.Net --caps=.Env \
  $(printf -- '--allow-callback=ble_%s ' state found connected failed dropped services characteristics \
    descriptors subscribed written value signal room happened)
```

Replace the contents of `main.blood` with this code. Then run `blood run`.

```rust
namespace hello

const SECOND: u64 = 1_000_000_000

pub fn main() -> u8 {
    provide { std.sys.Host, bleed.Native } {
        try { nearby()?; 0 } catch { e => { std.sys.Stdio.eprintln(e.text()); 1 } }
    }
}

/// Prints every device that advertises in the next five seconds.
fn nearby() needs { bleed.System, std.sys.Stdio } fails { bleed.BleError } {
    let b = bleed.Ble.open(.None, 10 * SECOND)?
    for ad in b.discover(5 * SECOND, [])? {
        std.sys.Stdio.eprintln("${ad.rssi ?? 0} dBm  ${ad.name}")
    }
}
```

macOS asks you one time if your terminal can use Bluetooth. Allow it.

<details>
<summary>Permissions in the install command, and how to write them by hand</summary>

By default, Blood gives no permissions to a package from Git. bleed needs C functions, the clock, sockets for D-Bus, one environment variable (`DBUS_SYSTEM_BUS_ADDRESS`) and its callbacks. Put this text in `package.blood`:

```blood
deps: [Dep { name: "bleed", source: .Git { url: "https://github.com/RaulSimpetru/bleed", tag: "v0.6.2" }, caps: [.Clock, .Net, .Env], allow_ffi: true, allow_callbacks: [
    "ble_state", "ble_found", "ble_connected", "ble_failed", "ble_dropped", "ble_services", "ble_characteristics",
    "ble_descriptors", "ble_subscribed", "ble_written", "ble_value", "ble_signal", "ble_room", "ble_happened"] }]
```

If bleed is a folder in your workspace, this text is sufficient: `Dep { name: "bleed", source: .Path { path: "../bleed" }, allow_ffi: true }`.

</details>

| System | Uses | Needs |
|---|---|---|
| macOS | Core Bluetooth | Permission for the terminal or the app |
| Windows 11 | WinRT | Nothing |
| Linux | BlueZ, over D-Bus | A running `bluetoothd` |
| Android 9 or later, 64-bit ARM | `android.bluetooth` | [One Java class and two permissions](docs/systems.md#in-an-android-app) |

## Examples

Put an example at the end of `main.blood` in the `hello` project.

### Read a value

`2A19` is the standard battery level. `find` stops at the first device that you accept.

```rust
fn battery(name: str) -> u8 needs { bleed.System } fails { bleed.BleError } {
    let b = bleed.Ble.open(.None, 10 * SECOND)?
    let .Some(ad) = b.find(10 * SECOND, [], |ad| ad.name == name)? else { fail .TimedOut }
    b.connect(ad.device, 20 * SECOND)?
    defer b.disconnect(ad.device)

    let level = b.characteristic(ad.device, "2A19")?
    b.read(level, 5 * SECOND)?[0]
}
```

### Monitor a heart rate

After you call `subscribe`, `next` gives you each value. It also tells you if the connection breaks.

```rust
fn watch(mut b: bleed.Ble, strap: bleed.Device) needs { bleed.System, std.sys.Stdio } fails { bleed.BleError } {
    b.subscribe(b.characteristic(strap, "2A37")?, 5 * SECOND)?
    while b.next(.None)? is .Some(event) {
        match event {
            .Notified { value, .. } => std.sys.Stdio.eprintln("${value[1]} bpm")
            .Disconnected { why, .. } => { std.sys.Stdio.eprintln("lost it: $why"); return }
            _ => {}
        }
    }
}
```

### Write a value

`write` waits until the device confirms the value. `write_unconfirmed` is faster. It waits only until there is room for the value.

```rust
fn switch_on(mut b: bleed.Ble, lamp: bleed.Device) needs { bleed.System } fails { bleed.BleError } {
    let light = b.characteristic(lamp, "2AE2")?
    b.write(light, [1], 5 * SECOND)?
}
```

## Repository

| File | Contents |
|---|---|
| [`docs/bleak.md`](docs/bleak.md) | All calls of bleak, their names in bleed, and the missing calls |
| [`docs/systems.md`](docs/systems.md) | Test results, differences between the systems, and use in an Android app |
| [`docs/speed.md`](docs/speed.md) | Measurements of bleed and btleplug on all four systems |
| [`DESIGN.md`](DESIGN.md) | The reasons for the design |
| [`bleed.blood`](bleed.blood) | The public calls of the library |
| [`cocoa.blood`](cocoa.blood), [`windows.blood`](windows.blood), [`linux.blood`](linux.blood), [`android.blood`](android.blood) | One file for each system |

## Issues and license

Reports from real devices help most, especially from Linux computers. Write an [issue](https://github.com/RaulSimpetru/bleed/issues). Give the system, the device and what happened.

bleed has the [MIT license](LICENSE). Some parts come from bleak, © 2020 Henrik Blidh, which [also has the MIT license](LICENSE-bleak). The authors of Blood, bleak and btleplug did not make bleed.
