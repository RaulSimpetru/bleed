# Speed of bleed and Rust's btleplug

We wrote the same small program with bleed and with btleplug 0.13.7. The program finds the device, connects, subscribes, counts the packets and disconnects.

- Each value is a median. The measurements are from December 2026.
- We used bleed 0.4.0 on macOS, Linux and Windows, and bleed 0.5.1 on Android.
- We measured macOS again with bleed 0.5.0. The results differed by a few percent, except the CPU time for 100,000 packets at once. That time was 194 ms for bleed, and 585 ms and 450 ms for the two Rust programs.
- No program lost a packet in these runs.
- Bluetooth needs some milliseconds for each packet. Thus a person does not notice the difference in delay.

In the tables, "Rust, one thread" is btleplug with the one-thread runtime of tokio.

## macOS

7 runs with a simulated device, without radio. The CPU time includes the simulation. That part is the same for all programs.

| | bleed | Rust | Rust, one thread |
|---|---|---|---|
| Delay of a packet, one packet per 9 ms | 25 µs | 65 µs | 53 µs |
| CPU time for 5 s, one packet per 9 ms | 56 ms | 87 ms | 74 ms |
| CPU time for 40,000 packets, 8 per ms | 429 ms | 1117 ms | 912 ms |
| CPU time for 100,000 packets at once | 171 ms | 529 ms | 426 ms |
| Memory | 6.2 MB | 8.1 MB | 7.7 MB |
| Program size | 557 KB | 769 KB | 769 KB |

## Linux

5 runs with the real BlueZ and a virtual controller, on an emulated computer. The emulation can have a different effect on each program. We did not measure on real hardware. The CPU time does not include BlueZ. In each row, the slowest bleed run used less CPU time than the fastest Rust run.

| CPU time | bleed | Rust | Rust, one thread |
|---|---|---|---|
| 1 packet (find and connect) | 27 ms | 129 ms | 84 ms |
| 555 packets, one per 9 ms | 201 ms | 485 ms | 371 ms |
| 4,000 packets, one per ms | 1828 ms | 3636 ms | 2862 ms |

## Windows 11

7 runs over real radio. The CPU time is about equal. Single runs of each program differ by a factor of up to 2, which is more than the difference between the medians.

| | bleed | Rust | Rust, one thread |
|---|---|---|---|
| CPU time for 555 packets, one per 9 ms | 939 M cycles | 1206 M | 1146 M |
| CPU time for 4,000 packets, one per ms | 2306 M cycles | 2530 M | 2606 M |
| Memory | 15.3 MB | 19.1 MB | 18.8 MB |
| Program size | 540 KB | 524 KB | 524 KB |

## Android 17

9 runs on an emulator on a Mac, without a phone. The CPU time includes only the app, not the Bluetooth process of Android. For 4,000 packets, the results are almost equal. In a different session, the same Rust program used 189 ms. Thus the difference is not larger than the difference between two sessions.

| | bleed | Rust | Rust, one thread |
|---|---|---|---|
| CPU time for 555 packets, one per 9 ms | 71 ms (62 to 80) | 90 ms (80 to 96) | 93 ms (84 to 103) |
| CPU time for 4,000 packets, one per ms | 185 ms (169 to 191) | 211 ms (199 to 240) | 211 ms (201 to 231) |
| Memory of the whole app | 16 MB | 16 to 17 MB | 16 to 17 MB |
| Library size | 755 KB | 866 KB | 866 KB |
