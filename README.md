<div align="center">

<a href="https://simpetru.com/bleed/"><img src="https://simpetru.com/bleed/bleed.gif" alt="The word BLEAK loses its last two letters and becomes BLEED, which drips" width="480"></a>

**Bluetooth Low Energy for Blood.**

[Website and film](https://simpetru.com/bleed/) · [Get started](#get-started) · [Examples](#examples) · [Coming from bleak](docs/bleak.md)

</div>

https://github.com/user-attachments/assets/4d4ed75e-187e-4444-9e0d-9215d9dae0db

> [!WARNING]
> **bleed is new, and so is Blood.** Only Windows has been tested over real radio. On macOS that was only scanning, and Linux and Android have only run against simulated devices, no phone yet. [What has been tried](docs/systems.md#what-has-been-tried) has the details.

bleed finds Bluetooth Low Energy devices, connects to them, and reads and writes their data. It does what [bleak](https://github.com/hbldh/bleak) does for Python, in [Blood](https://github.com/anomalyco/blood).

- **One library, four systems.** The same calls work on macOS, Windows, Linux and Android.
- **No callbacks to write.** Calls wait for their answer, up to a time you give. Everything a device sends on its own comes from `next`.
- **Late answers stay apart.** If a request times out, the next one like it first waits for the old answer, so it never gets the wrong one.
- **Light.** On a Mac, 40,000 packets from a simulated device took 429 ms of CPU time. Rust's btleplug took 912 ms. On Windows the two are about equal. [All measurements](docs/speed.md)
- **Little underneath.** It calls Core Bluetooth and WinRT directly and speaks D-Bus to BlueZ by itself. There is one short C file each for Windows and Android, and one Java class for Android.

## Get started

You need [Blood](https://github.com/anomalyco/blood#get-started) 0.0.22. Run these commands in a terminal:

```sh
blood new hello && cd hello
blood pkg add github:RaulSimpetru/bleed@v0.6.1 --allow-ffi --caps=.Clock --caps=.Net --caps=.Env \
  $(printf -- '--allow-callback=ble_%s ' state found connected failed dropped services characteristics \
    descriptors subscribed written value signal room happened)
```

Then replace `main.blood` with this, and run `blood run`:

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

macOS asks once whether your terminal may use Bluetooth.

<details>
<summary>What the install command allows, and how to write it by hand</summary>

Blood gives a package from Git nothing by default. bleed needs C functions, the clock, sockets for D-Bus, one environment variable (`DBUS_SYSTEM_BUS_ADDRESS`) and its callbacks. In `package.blood`:

```blood
deps: [Dep { name: "bleed", source: .Git { url: "https://github.com/RaulSimpetru/bleed", tag: "v0.6.1" }, caps: [.Clock, .Net, .Env], allow_ffi: true, allow_callbacks: [
    "ble_state", "ble_found", "ble_connected", "ble_failed", "ble_dropped", "ble_services", "ble_characteristics",
    "ble_descriptors", "ble_subscribed", "ble_written", "ble_value", "ble_signal", "ble_room", "ble_happened"] }]
```

From a folder in your workspace, `Dep { name: "bleed", source: .Path { path: "../bleed" }, allow_ffi: true }` is enough.

</details>

| System | Uses | Needs |
|---|---|---|
| macOS | Core Bluetooth | Permission for the terminal or the app |
| Windows 11 | WinRT | Nothing more |
| Linux | BlueZ, over D-Bus | A running `bluetoothd` |
| Android 9 or later, 64-bit ARM | `android.bluetooth` | [One Java class and two permissions](docs/systems.md#in-an-android-app) |

## Examples

Paste an example at the end of `main.blood` in the `hello` project.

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

### Follow a heart rate

After `subscribe`, every value arrives from `next`. So does a lost connection.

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

`write` waits until the device confirms it. `write_unconfirmed` is faster and only waits for room.

```rust
fn switch_on(mut b: bleed.Ble, lamp: bleed.Device) needs { bleed.System } fails { bleed.BleError } {
    let light = b.characteristic(lamp, "2AE2")?
    b.write(light, [1], 5 * SECOND)?
}
```

## Repository

| File | Contents |
|---|---|
| [`docs/bleak.md`](docs/bleak.md) | Every call of bleak and its name here, and what is missing |
| [`docs/systems.md`](docs/systems.md) | What has been tried, where the systems differ, how to use it in an Android app |
| [`docs/speed.md`](docs/speed.md) | Measurements against btleplug on all four systems |
| [`DESIGN.md`](DESIGN.md) | Why it is built this way |
| [`bleed.blood`](bleed.blood) | The library's public calls |
| [`cocoa.blood`](cocoa.blood), [`windows.blood`](windows.blood), [`linux.blood`](linux.blood), [`android.blood`](android.blood) | One file for each system |

## Issues and license

Reports from real devices help most, above all from Android phones and Linux computers. Write an [issue](https://github.com/RaulSimpetru/bleed/issues) with the system, the device and what happened.

bleed is [MIT licensed](LICENSE). Parts come from bleak, © 2020 Henrik Blidh, [also MIT](LICENSE-bleak). It is not made by the authors of Blood, bleak or btleplug.
