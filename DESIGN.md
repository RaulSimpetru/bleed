# Porting bleak to Blood

All of [bleak](https://github.com/hbldh/bleak) 3.1.0 as one Blood package: the same calls on every system, installable from Git, and cheaper to run than Rust's btleplug.

## Decisions

- **Calls wait, events come from `next`.** bleak is `async` with callbacks. Here a request waits for its answer with a timeout, and everything unasked (advertisements, notifications, lost links) comes from one `next`. A program with its own poll loop watches `fd()`.
- **Late answers.** A request that timed out still has its answer coming. The next request of that kind on that attribute first waits for it. (bleak takes the late answer for the new one.) Bluetooth allows one open request per link, so nothing is lost by waiting.
- **Attributes are told apart by handle, not UUID**, so a device may have two characteristics with the same UUID.
- **No `std.Unsafe`**, which Blood refuses to packages from Git. The library copies foreign memory with `memcpy` and `getBytes:length:` instead of reading it. WinRT is called through tables of function pointers, which counts as unsafe too, so `windows.c` does that (three short functions); everything else about WinRT is in `windows.blood`.
- **All systems speak in records.** Callbacks run on the system's threads. Each writes one record into a pipe (Windows: a queue in memory; a loopback socket took more CPU), and `bleed.blood` does the rest on the caller's thread. On Linux there are no callbacks: D-Bus messages are turned into records where they are read.
- **D-Bus is spoken directly** (`dbus.blood`), without libdbus. Its messages are byte for byte those of dbus-fast, which bleak uses.
- **Linux: the packet size is asked for once, at the end of `connect`.** BlueZ neither announces it nor lists it for a device that is not connected, so what it had told before said 23.
- **Linux: one bus connection per device**, as in bleak: BlueZ would otherwise turn old notifications on again at the next connection.
- **WinRT's numbers are generated** by `tools/winrt.py` from the Windows SDK's headers, so no interface id or position is typed by hand.
- **bleak's name tables are generated** by `tools/names.py`.
- **One Android backend.** bleak has two because Python has two ways onto Android.
- **Android: Java asks and answers, Blood decides.** Android calls back only Java classes, so there has to be one. It also makes the requests: through JNI each would take a dozen calls. Its answers go through a pipe, so no Blood code runs on Android's threads. A callback never waits for room in the pipe, because Android would drop the next notifications: what does not fit, a thread puts in later. At first every packet went through that thread; that took more CPU than btleplug for 4,000 packets, so now a callback writes to the pipe itself.
- **Android passes for Linux in Blood** (`std.os.target()` and `@target`), so `android.c` is in Linux programs too, where it only says "not Android". `Ble.droid` keeps the answer.
- **Android: one request at a time per device**, unconfirmed writes included. So a request first waits for every overdue answer, not just one of its own kind.

## Open

- **macOS**: this Mac's own Bluetooth being turned off during a real connection; so far only simulated.
- **Windows**: `pair`, `unpair`, and Bluetooth being turned off, for want of a device to pair with.
- **Linux**: real radio.
- **Android**: on a real phone, a new pairing (a Mac refuses to be asked, so it takes another device) and Bluetooth being turned off; more phones, and one that is busy.

bleak is MIT, © 2020 Henrik Blidh; `LICENSE-bleak` goes with the parts taken from it.
