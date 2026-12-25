package blood.bleed;

import android.Manifest;
import android.bluetooth.*;
import android.bluetooth.le.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.os.*;
import android.system.*;
import java.io.*;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

/**
 * The Android half of the Blood package `bleed`. Android calls back only Java classes, so this one asks Android and puts
 * what it answers into a pipe, one record each, as the other systems' callbacks do. android.blood has the rest.
 * An app sets `context` before its Blood code calls `Ble.open`, and has the permissions already.
 */
public final class Ble {
    public static volatile Context context;

    private static final UUID NOTIFYING = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb");
    private static final Map<Long, BluetoothDevice> seen = new ConcurrentHashMap<>(); // keeps what kind of address it is
    private static final Map<Long, Link> links = new ConcurrentHashMap<>();
    private static final ArrayDeque<byte[]> late = new ArrayDeque<>(); // records that the pipe had no room for
    private static ParcelFileDescriptor owner; // closes the pipe if it is ever collected, so it is kept
    private static FileDescriptor to; // the pipe
    private static final ArrayDeque<Long> scans = new ArrayDeque<>(); // when the last five began
    private static BluetoothAdapter adapter;
    private static volatile ScanCallback scan;
    private static int count; // of connections, so that no key passes for one of an earlier connection

    /** What android.c calls. The answer's first byte: 0 and the result, or why not (1: the text that follows). */
    static byte[] call(int what, long device, long attribute, boolean on, byte[] data) {
        try {
            byte[] result = answer(what, device, attribute, on, data);
            byte[] out = new byte[1 + result.length];
            System.arraycopy(result, 0, out, 1, result.length);
            return out;
        } catch (SecurityException e) {
            return new byte[] {3};
        } catch (Off e) {
            return new byte[] {4};
        } catch (Exception e) {
            return text(1, e.getMessage() == null ? e.toString() : e.getMessage());
        }
    }

    private static byte[] answer(int what, long device, long attribute, boolean on, byte[] data) throws Exception {
        // Android 17 would take these, and scan or connect never.
        if ("FCB".indexOf(what) >= 0 && !adapter.isEnabled()) throw new Off();
        switch (what) {
            case 'S': return open((int) attribute);
            case 'F': return scan(data);
            case 'f': return stopScan();
            case 'C': return connect(device);
            case 'n': { String name = device(device).getName(); return name == null ? new byte[0] : name.getBytes(StandardCharsets.UTF_8); }
            case 'B': return pair(device);
        }
        Link l = links.get(device);
        if (what == 'c') return new byte[] {(byte) (l != null && l.connected ? 1 : 0)};
        if (what == 'D' || what == 'd') { // politely, or at once
            if (l == null) return new byte[] {0};
            l.gatt.disconnect();
            if (what == 'd') { links.remove(device); l.gatt.close(); }
            return new byte[] {1};
        }
        if (l == null) throw new IOException("the device is not connected");
        BluetoothGatt g = l.gatt;
        switch (what) {
            case 't': return new byte[] {(byte) l.mtu, (byte) (l.mtu >> 8)};
            case 'T': return began(g.requestMtu(517)); // the most there is; Android starts with 23
            case 'V': return began(g.discoverServices());
            case 'R': return began(g.readRemoteRssi());
            case 'v': { byte[] value = l.last.get(attribute); return value == null ? new byte[0] : join(new byte[] {1}, value); }
        }
        // A key is [connection u32][descriptor's number or 0, u16][characteristic's handle u16].
        BluetoothGattCharacteristic c = l.characteristics.get((int) (attribute & 0xffff));
        int n = (int) (attribute >> 16 & 0xffff);
        BluetoothGattDescriptor d = n == 0 ? null : c.getDescriptors().get(n - 1);
        switch (what) {
            case 'A': return began(d == null ? g.readCharacteristic(c) : g.readDescriptor(d));
            case 'W': return d == null ? write(g, c, data, on) : write(g, d, data);
            case 'N': {
                BluetoothGattDescriptor x = c.getDescriptor(NOTIFYING);
                if (x == null) throw new IOException("the characteristic has no descriptor 2902 to turn notifications on with");
                if (!g.setCharacteristicNotification(c, on)) throw new IOException("Android could not turn notifications on or off");
                boolean notify = (c.getProperties() & BluetoothGattCharacteristic.PROPERTY_NOTIFY) != 0;
                return write(g, x, new byte[] {(byte) (!on ? 0 : notify ? 1 : 2), 0});
            }
        }
        throw new IllegalArgumentException("call " + what);
    }

    private static byte[] began(boolean did) throws IOException {
        if (!did) throw new IOException("Android did not take the request");
        return new byte[0];
    }

    /** `pipe` is where the records go; it does not block. Answers how Bluetooth is. */
    private static byte[] open(int pipe) throws Exception {
        if (context == null) throw new IOException("set blood.bleed.Ble.context first");
        if (Looper.myLooper() == Looper.getMainLooper()) throw new IOException("call this from a thread of your own: Android reports on the main one");
        String[] needed = Build.VERSION.SDK_INT >= 31
            ? new String[] {Manifest.permission.BLUETOOTH_SCAN, Manifest.permission.BLUETOOTH_CONNECT}
            : new String[] {Manifest.permission.ACCESS_FINE_LOCATION};
        for (String p : needed) if (context.checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) throw new SecurityException(p);
        BluetoothManager manager = (BluetoothManager) context.getSystemService(Context.BLUETOOTH_SERVICE);
        BluetoothAdapter found = manager == null ? null : manager.getAdapter();
        if (found == null || !context.getPackageManager().hasSystemFeature(PackageManager.FEATURE_BLUETOOTH_LE)) return new byte[] {2};
        if (!found.isEnabled()) return new byte[] {4};
        if (adapter != null) throw new IOException("Bluetooth is open already");
        adapter = found;
        IntentFilter filter = new IntentFilter(BluetoothAdapter.ACTION_STATE_CHANGED);
        filter.addAction(BluetoothDevice.ACTION_BOND_STATE_CHANGED);
        context.registerReceiver(new Told(), filter);

        owner = ParcelFileDescriptor.adoptFd(pipe);
        to = owner.getFileDescriptor();
        Thread writer = new Thread(Ble::catchUp, "bleed");
        writer.setDaemon(true);
        writer.start();
        return new byte[] {5};
    }

    /** Writes what the pipe has room for. */
    private static int put(byte[] record) {
        try {
            return Os.write(to, record, 0, record.length);
        } catch (ErrnoException | InterruptedIOException e) {
            return 0; // full, or interrupted: catchUp tries again
        }
    }

    /** Puts what the pipe had no room for. No callback may wait for that: Android would drop the next ones. */
    private static void catchUp() {
        StructPollfd room = new StructPollfd();
        room.fd = to;
        room.events = (short) OsConstants.POLLOUT;
        while (true) {
            try {
                synchronized (late) { while (late.isEmpty()) late.wait(); }
                Os.poll(new StructPollfd[] {room}, -1);
            } catch (ErrnoException | InterruptedException e) {
                continue;
            }
            synchronized (late) {
                byte[] first = late.removeFirst();
                int n = put(first);
                if (n < first.length) late.addFirst(Arrays.copyOfRange(first, n, first.length));
            }
        }
    }

    private static void emit(int kind, long device, long attribute, int status, byte[] data) {
        byte[] record = ByteBuffer.allocate(22 + data.length).order(ByteOrder.LITTLE_ENDIAN)
            .put((byte) kind).putInt(data.length).putLong(device).putLong(attribute).put((byte) status).put(data).array();
        synchronized (late) {
            int n = late.isEmpty() ? put(record) : 0;
            if (n == record.length) return;
            late.addLast(Arrays.copyOfRange(record, n, record.length));
            late.notify();
        }
    }

    /** The answer to a request: what it asked for, or the device's or Android's reason. */
    private static void done(int kind, long device, long attribute, int status, byte[] data) {
        if (status == BluetoothGatt.GATT_SUCCESS) emit(kind, device, attribute, 0, data);
        // 0x80 to 0x8f are Android's own, for instance 133, "something went wrong"; the others are the device's.
        else emit(kind, device, attribute, 1, text(status < 0x80 || status > 0x8f && status < 0x100 ? status : 0, "Android's Bluetooth error " + status));
    }

    private static byte[] text(int first, String s) { return join(new byte[] {(byte) first}, s.getBytes(StandardCharsets.UTF_8)); }

    private static byte[] join(byte[] a, byte[] b) {
        byte[] out = Arrays.copyOf(a, a.length + b.length);
        System.arraycopy(b, 0, out, a.length, b.length);
        return out;
    }

    private static long key(BluetoothDevice d) { return Long.parseLong(d.getAddress().replace(":", ""), 16); }

    private static BluetoothDevice device(long key) {
        BluetoothDevice d = seen.get(key);
        if (d != null) return d;
        StringBuilder address = new StringBuilder(String.format("%012X", key));
        for (int i = 10; i > 0; i -= 2) address.insert(i, ':');
        return adapter.getRemoteDevice(address.toString());
    }

    private static final class Off extends Exception { }

    private static final class Told extends BroadcastReceiver {
        @Override public void onReceive(Context context, Intent intent) {
            if (BluetoothAdapter.ACTION_STATE_CHANGED.equals(intent.getAction())) {
                int state = intent.getIntExtra(BluetoothAdapter.EXTRA_STATE, 0);
                if (state == BluetoothAdapter.STATE_ON) emit('S', 0, 0, 5, new byte[0]);
                if (state != BluetoothAdapter.STATE_TURNING_OFF) return;
                scan = null;
                for (Link l : links.values()) l.drop("Bluetooth was turned off");
                emit('S', 0, 0, 4, new byte[0]);
                return;
            }
            BluetoothDevice d = intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE);
            int bond = intent.getIntExtra(BluetoothDevice.EXTRA_BOND_STATE, 0);
            if (d != null && bond != BluetoothDevice.BOND_BONDING) bonded(key(d), bond == BluetoothDevice.BOND_BONDED);
        }
    }

    private static void bonded(long device, boolean did) { emit('B', device, 0, did ? 0 : 1, did ? new byte[0] : text(0, "Android could not pair")); }

    private static byte[] pair(long key) throws IOException {
        BluetoothDevice d = device(key);
        if (d.getBondState() == BluetoothDevice.BOND_BONDED) { bonded(key, true); return new byte[0]; }
        return began(d.getBondState() == BluetoothDevice.BOND_BONDING || d.createBond());
    }

    private static byte[] scan(byte[] services) throws IOException, Off {
        stopScan();
        BluetoothLeScanner s = adapter.getBluetoothLeScanner();
        if (s == null) throw new Off();
        // Older Androids just find nothing then.
        long now = SystemClock.elapsedRealtime();
        if (scans.size() == 5 && now - scans.peekFirst() < 30500)
            throw new IOException("Android allows five scans in 30 seconds: try again in " + (30500 - now + scans.peekFirst() + 999) / 1000 + " s");
        if (scans.size() == 5) scans.removeFirst();
        scans.addLast(now);
        List<ScanFilter> filters = new ArrayList<>();
        for (int i = 0; i < services.length; i += 36)
            filters.add(new ScanFilter.Builder().setServiceUuid(ParcelUuid.fromString(new String(services, i, 36, StandardCharsets.US_ASCII))).build());
        ScanSettings settings = new ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY).setReportDelay(0)
            .setPhy(ScanSettings.PHY_LE_ALL_SUPPORTED).setNumOfMatches(ScanSettings.MATCH_NUM_MAX_ADVERTISEMENT)
            .setMatchMode(ScanSettings.MATCH_MODE_AGGRESSIVE).setCallbackType(ScanSettings.CALLBACK_TYPE_ALL_MATCHES).build();
        scan = new ScanCallback() {
            @Override public void onScanResult(int type, ScanResult r) {
                long key = key(r.getDevice());
                seen.put(key, r.getDevice());
                int signal = Math.max(-128, Math.min(127, r.getRssi()));
                emit('F', key, 0, signal + 128, r.getScanRecord() == null ? new byte[0] : r.getScanRecord().getBytes());
            }
            @Override public void onScanFailed(int code) { if (scan == this) emit('X', 0, 0, 1, text(0, "Android could not scan: error " + code)); }
        };
        s.startScan(filters, settings, scan);
        return new byte[0];
    }

    private static byte[] stopScan() {
        BluetoothLeScanner s = adapter.getBluetoothLeScanner();
        if (scan != null && s != null) s.stopScan(scan);
        scan = null;
        return new byte[0];
    }

    private static byte[] connect(long key) throws IOException {
        Link l = new Link(key, (long) ++count << 32);
        links.put(key, l);
        l.gatt = device(key).connectGatt(context, false, l, BluetoothDevice.TRANSPORT_LE);
        if (l.gatt == null) { links.remove(key); throw new IOException("Android could not connect"); }
        return new byte[0];
    }

    @SuppressWarnings("deprecation")
    private static byte[] write(BluetoothGatt g, BluetoothGattCharacteristic c, byte[] data, boolean confirmed) throws IOException {
        int type = confirmed ? BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT : BluetoothGattCharacteristic.WRITE_TYPE_NO_RESPONSE;
        if (Build.VERSION.SDK_INT >= 33) return took(g.writeCharacteristic(c, data, type));
        c.setWriteType(type);
        c.setValue(data);
        return began(g.writeCharacteristic(c));
    }

    @SuppressWarnings("deprecation")
    private static byte[] write(BluetoothGatt g, BluetoothGattDescriptor d, byte[] data) throws IOException {
        if (Build.VERSION.SDK_INT >= 33) return took(g.writeDescriptor(d, data));
        d.setValue(data);
        return began(g.writeDescriptor(d));
    }

    private static byte[] took(int code) throws IOException {
        if (code != BluetoothStatusCodes.SUCCESS) throw new IOException("Android did not take the write: error " + code);
        return new byte[0];
    }

    /** One connection. Android calls it on threads of its own; before Android 13 without the value. */
    @SuppressWarnings("deprecation")
    private static final class Link extends BluetoothGattCallback {
        final long device, connection;
        final Map<Integer, BluetoothGattCharacteristic> characteristics = new ConcurrentHashMap<>(); // by handle
        final Map<Long, byte[]> last = new ConcurrentHashMap<>(); // the values last seen, by key
        volatile BluetoothGatt gatt;
        volatile boolean connected;
        volatile int mtu = 23;

        Link(long device, long connection) { this.device = device; this.connection = connection; }

        long key(BluetoothGattCharacteristic c) { return connection | c.getInstanceId() & 0xffff; }
        long key(BluetoothGattDescriptor d) { return key(d.getCharacteristic()) | (long) d.getCharacteristic().getDescriptors().indexOf(d) + 1 << 16; }

        void drop(String why) {
            connected = false;
            if (!links.remove(device, this)) return;
            if (gatt != null) gatt.close();
            emit('D', device, 0, 0, why.isEmpty() ? new byte[0] : text(0, why));
        }

        @Override public void onConnectionStateChange(BluetoothGatt g, int status, int state) {
            gatt = g;
            if (state == BluetoothProfile.STATE_CONNECTED && status == BluetoothGatt.GATT_SUCCESS) {
                connected = true;
                emit('C', device, 0, 0, new byte[0]);
            } else if (state == BluetoothProfile.STATE_DISCONNECTED || status != BluetoothGatt.GATT_SUCCESS) {
                // 0: we did; 19: the device did
                drop(status == 0 || status == 19 ? "" : status == 8 ? "the device is out of range"
                    : status == BluetoothGatt.GATT_FAILURE ? "Android gives no reason" : "Android's Bluetooth error " + status);
            }
        }
        @Override public void onMtuChanged(BluetoothGatt g, int size, int status) {
            if (status == BluetoothGatt.GATT_SUCCESS) mtu = size;
            done('T', device, 0, status, new byte[0]);
        }
        @Override public void onServicesDiscovered(BluetoothGatt g, int status) {
            // [kind][handle u16][properties u32][key u64][UUID], 31 bytes each. Android does not tell a descriptor's
            // handle; bleak counts on from its characteristic's.
            ByteArrayOutputStream all = new ByteArrayOutputStream();
            for (BluetoothGattService s : g.getServices()) {
                add(all, 's', s.getInstanceId(), 0, 0, s.getUuid());
                for (BluetoothGattCharacteristic c : s.getCharacteristics()) {
                    characteristics.put(c.getInstanceId() & 0xffff, c);
                    add(all, 'c', c.getInstanceId(), c.getProperties(), key(c), c.getUuid());
                    int n = 0;
                    for (BluetoothGattDescriptor d : c.getDescriptors()) add(all, 'd', c.getInstanceId() + ++n, 0, key(d), d.getUuid());
                }
            }
            done('V', device, 0, status, all.toByteArray());
        }
        private static void add(ByteArrayOutputStream all, int kind, int handle, int properties, long key, UUID id) {
            byte[] one = ByteBuffer.allocate(31).order(ByteOrder.LITTLE_ENDIAN).put((byte) kind).putShort((short) handle).putInt(properties).putLong(key)
                .order(ByteOrder.BIG_ENDIAN).putLong(id.getMostSignificantBits()).putLong(id.getLeastSignificantBits()).array();
            all.write(one, 0, one.length);
        }
        @Override public void onReadRemoteRssi(BluetoothGatt g, int signal, int status) { done('R', device, 0, status, new byte[] {(byte) (signal + 128)}); }

        private void read(long key, byte[] value, int status) {
            if (value == null) value = new byte[0];
            if (status == BluetoothGatt.GATT_SUCCESS) last.put(key, value);
            done('A', device, key, status, value);
        }
        @Override public void onCharacteristicRead(BluetoothGatt g, BluetoothGattCharacteristic c, byte[] value, int status) { read(key(c), value, status); }
        @Override public void onCharacteristicRead(BluetoothGatt g, BluetoothGattCharacteristic c, int status) { read(key(c), c.getValue(), status); }
        @Override public void onDescriptorRead(BluetoothGatt g, BluetoothGattDescriptor d, int status, byte[] value) { read(key(d), value, status); }
        @Override public void onDescriptorRead(BluetoothGatt g, BluetoothGattDescriptor d, int status) { read(key(d), d.getValue(), status); }

        @Override public void onCharacteristicChanged(BluetoothGatt g, BluetoothGattCharacteristic c, byte[] value) {
            long key = key(c);
            last.put(key, value);
            emit('U', device, key, 0, value);
        }
        @Override public void onCharacteristicChanged(BluetoothGatt g, BluetoothGattCharacteristic c) { onCharacteristicChanged(g, c, c.getValue()); }

        @Override public void onCharacteristicWrite(BluetoothGatt g, BluetoothGattCharacteristic c, int status) { done('W', device, key(c), status, new byte[0]); }
        @Override public void onDescriptorWrite(BluetoothGatt g, BluetoothGattDescriptor d, int status) {
            if (d.getUuid().equals(NOTIFYING)) done('N', device, key(d.getCharacteristic()), status, new byte[0]);
            else done('W', device, key(d), status, new byte[0]);
        }
    }
}
