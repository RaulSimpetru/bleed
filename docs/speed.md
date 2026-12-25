# Speed against Rust's btleplug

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
