# From bleak to bleed

All of [bleak](https://github.com/hbldh/bleak) 3.1.0, except passive scanning, choosing between several adapters, and Linux's `AcquireNotify` and scan filters other than services. Acting as a peripheral is missing in both.

| bleak | bleed |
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

## Waiting

A call that waits for one device keeps what arrives meanwhile for `next`. A request that timed out is still answered some time later; the next one like it waits for that answer first, so it never gets the wrong one. A program with its own poll loop watches `b.fd()`, then calls `b.next(.Some(0))` until it answers `None`.
