# The design of bleed

bleed is a version of all of [bleak](https://github.com/hbldh/bleak) 3.1.0 as one Blood package. The calls are the same on each system. You can install the package from Git. A goal is to use less CPU time than Rust's btleplug.

## Decisions

### All systems

- **Calls wait. Events come from `next`.** bleak uses `async` and callbacks. In bleed, a request waits for its answer and has a maximum time. `next` gives everything that arrives without a request: advertisements, notifications and lost connections. A program with its own poll loop monitors `fd()`.
- **Late answers.** If a request times out, its answer can still arrive later. The next request of the same type on the same attribute waits for that answer first. bleak uses the late answer for the new request. Bluetooth permits only one open request for each connection, so the wait costs nothing.
- **The library identifies attributes by handle, not by UUID.** Thus a device can have two characteristics with the same UUID.
- **The library does not use `std.Unsafe`.** Blood does not permit it in packages from Git. The library copies foreign memory with `memcpy` and `getBytes:length:`. It does not read that memory directly.
- **All systems use records.** Callbacks run on the threads of the system. Each callback writes one record into a pipe, and `bleed.blood` does the remaining work on the thread of the caller. Windows uses a queue in memory, because a loopback socket used more CPU time. Linux has no callbacks: the library changes each D-Bus message into a record when it reads the message.
- **`tools/names.py` generates the name tables of bleak.**

### Windows

- **`windows.c` calls the function pointers of WinRT.** WinRT has tables of function pointers, and Blood also counts a call through them as unsafe. The file has three short functions. All other WinRT code is in `windows.blood`.
- **`tools/winrt.py` generates the numbers of WinRT** from the headers of the Windows SDK. Thus nobody types an interface ID or a position by hand.

### Linux

- **`dbus.blood` sends and reads D-Bus messages without libdbus.** Its messages are identical, byte for byte, to the messages of dbus-fast. bleak uses dbus-fast.
- **The library asks for the packet size one time, at the end of `connect`.** BlueZ does not announce the size. It also does not list the size for a device that is not connected. Thus an earlier value from BlueZ can be 23, which is too small.
- **Each device has its own bus connection**, as in bleak. With a shared connection, BlueZ starts old notifications again at the next connection.

### Android

- **There is one Android backend.** bleak has two, because Python has two ways to run on Android.
- **Java sends requests and receives answers. Blood makes the decisions.** Android calls only Java classes, so one Java class is necessary. This class also makes the requests, because each request through JNI needs approximately twelve calls. The answers go through a pipe, so no Blood code runs on the threads of Android.
- **A callback never waits for room in the pipe.** If it waits, Android discards the next notifications. If the pipe is full, a thread writes the data later. In the first version, each packet went through that thread. For 4,000 packets, that version used more CPU time than btleplug. Now the callback writes to the pipe itself.
- **Blood reports Android as Linux** (`std.os.target()` and `@target`). Thus Linux programs also contain `android.c`. There, the file only reports "not Android". `Ble.droid` keeps the answer.
- **Each device has only one open request**, and this includes unconfirmed writes. Thus a request waits for all late answers first, not only for answers of its own type.

## Tests that we still need

- **macOS**: Bluetooth off on the Mac during a real connection. This test ran only with a simulated device.
- **Windows**: `pair`, `unpair` and Bluetooth off. We had no device to pair with.
- **Linux**: all tests over real radio.
- **Android**: a new pairing and Bluetooth off on a real phone. A Mac refuses a new pairing, so this test needs a different device. We also need tests with more phones and with a busy phone.

bleak has the MIT license, © 2020 Henrik Blidh. `LICENSE-bleak` applies to the parts that come from bleak.
