# If you know bleak

bleed has all functions of [bleak](https://github.com/hbldh/bleak) 3.1.0 except these:

- Passive scans.
- The selection of one of several Bluetooth adapters.
- On Linux, `AcquireNotify`, and scan filters for anything other than services.

bleak and bleed cannot make your computer act as a Bluetooth device.

| bleak | bleed |
|---|---|
| `BleakScanner.discover`, `find_device_by_filter` | `discover`, `find`; or `scan`, `next`, `stop_scan` |
| `BleakClient(address)` | `device(id)`, for a device that this computer found before; `connected`, for devices that are connected now |
| `connect`, `disconnect`, `is_connected` | The same names. `connect` also finds all services and descriptors. `connect_for` finds only the services that you name |
| `pair`, `unpair` | The same names, for devices that do not ask for a code. On macOS, both give `Unsupported`, because macOS pairs by itself when a device asks. On Android, `unpair` gives `Unsupported`, as in bleak |
| `services`, `get_characteristic` | `services`, `characteristic(device, uuid)`, `characteristic_at(device, handle)` |
| `read_gatt_char`, `write_gatt_char` | `read`; `write`, which the device confirms if the characteristic permits it; `write_unconfirmed`, which waits only for room |
| `read_gatt_descriptor`, `write_gatt_descriptor` | `read_descriptor`, `write_descriptor` |
| `start_notify` and its callback, `stop_notify` | `subscribe`, then `Notified` events from `next`; `unsubscribe` |
| `disconnected_callback` | A `Disconnected` event from `next` |
| `mtu_size`, `max_write_without_response_size` | `mtu`, `max_write` |
| `use_cached` | `cached` |
| macOS: `get_rssi`, `notification_discriminator` | `signal` (also on Android), `read_where` |
| `uuids`, `assigned_numbers` | `name_of`, `name_of_company`, `name_of_refusal` |

## How calls wait

While a call waits for one device, other events can arrive. The library keeps them for `next`.

If a request times out, its answer can still arrive later. The next request of the same type waits for that answer first. Thus it does not get the wrong answer.

If your program has its own poll loop, monitor `b.fd()`. When it is ready, call `b.next(.Some(0))` again and again until the result is `None`.
