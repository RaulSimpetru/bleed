"""Writes ../winrt.blood: the WinRT methods and callbacks windows.blood uses, from the C++/WinRT headers of a Windows SDK.

python3 winrt.py "<SDK>/Include/<version>/cppwinrt/winrt/impl"
"""
import glob, os, re, sys, uuid

METHODS = """
ADAPTER_DEFAULT      BluetoothAdapterStatics.GetDefaultAsync
ADAPTER_CENTRAL      BluetoothAdapter.get_IsCentralRoleSupported
ADAPTER_RADIO        BluetoothAdapter.GetRadioAsync
RADIO_STATE          Radio.get_State
RADIO_ON_CHANGE      Radio.add_StateChanged
WATCHER_MODE         BluetoothLEAdvertisementWatcher.put_ScanningMode
WATCHER_STATUS       BluetoothLEAdvertisementWatcher.get_Status
WATCHER_START        BluetoothLEAdvertisementWatcher.Start
WATCHER_STOP         BluetoothLEAdvertisementWatcher.Stop
WATCHER_ON_FOUND     BluetoothLEAdvertisementWatcher.add_Received
WATCHER_OFF_FOUND    BluetoothLEAdvertisementWatcher.remove_Received
WATCHER_EXTENDED     BluetoothLEAdvertisementWatcher2.put_AllowExtendedAdvertisements
FOUND_SIGNAL         BluetoothLEAdvertisementReceivedEventArgs.get_RawSignalStrengthInDBm
FOUND_ADDRESS        BluetoothLEAdvertisementReceivedEventArgs.get_BluetoothAddress
FOUND_TYPE           BluetoothLEAdvertisementReceivedEventArgs.get_AdvertisementType
FOUND_AD             BluetoothLEAdvertisementReceivedEventArgs.get_Advertisement
FOUND_ADDRESS_TYPE   BluetoothLEAdvertisementReceivedEventArgs2.get_BluetoothAddressType
AD_SECTIONS          BluetoothLEAdvertisement.get_DataSections
SECTION_TYPE         BluetoothLEAdvertisementDataSection.get_DataType
SECTION_DATA         BluetoothLEAdvertisementDataSection.get_Data
DEVICE_FROM          BluetoothLEDeviceStatics.FromBluetoothAddressAsync
DEVICE_FROM_TYPED    BluetoothLEDeviceStatics2.FromBluetoothAddressWithBluetoothAddressTypeAsync
DEVICE_NAME          BluetoothLEDevice.get_Name
DEVICE_INFORMATION   BluetoothLEDevice2.get_DeviceInformation
DEVICE_SERVICES      BluetoothLEDevice3.GetGattServicesWithCacheModeAsync
DEVICE_ID            BluetoothLEDevice4.get_BluetoothDeviceId
SESSION_FROM         GattSessionStatics.FromDeviceIdAsync
SESSION_CAN_MAINTAIN GattSession.get_CanMaintainConnection
SESSION_MAINTAIN     GattSession.put_MaintainConnection
SESSION_MAX_PDU      GattSession.get_MaxPduSize
SESSION_STATUS       GattSession.get_SessionStatus
SESSION_ON_CHANGE    GattSession.add_SessionStatusChanged
SESSION_OFF_CHANGE   GattSession.remove_SessionStatusChanged
SESSION_NEW_STATUS   GattSessionStatusChangedEventArgs.get_Status
SERVICES_STATUS      GattDeviceServicesResult.get_Status
SERVICES_ERROR       GattDeviceServicesResult.get_ProtocolError
SERVICES_LIST        GattDeviceServicesResult.get_Services
SERVICE_UUID         GattDeviceService.get_Uuid
SERVICE_HANDLE       GattDeviceService.get_AttributeHandle
SERVICE_CHILDREN     GattDeviceService3.GetCharacteristicsWithCacheModeAsync
CHARACTERISTICS_STATUS GattCharacteristicsResult.get_Status
CHARACTERISTICS_ERROR  GattCharacteristicsResult.get_ProtocolError
CHARACTERISTICS_LIST   GattCharacteristicsResult.get_Characteristics
CHAR_PROPERTIES      GattCharacteristic.get_CharacteristicProperties
CHAR_UUID            GattCharacteristic.get_Uuid
CHAR_HANDLE          GattCharacteristic.get_AttributeHandle
CHAR_READ            GattCharacteristic.ReadValueWithCacheModeAsync
CHAR_ON_VALUE        GattCharacteristic.add_ValueChanged
CHAR_OFF_VALUE       GattCharacteristic.remove_ValueChanged
CHAR_CHILDREN        GattCharacteristic3.GetDescriptorsWithCacheModeAsync
CHAR_WRITE           GattCharacteristic3.WriteValueWithResultAndOptionAsync
CHAR_NOTIFY          GattCharacteristic3.WriteClientCharacteristicConfigurationDescriptorWithResultAsync
DESCRIPTORS_STATUS   GattDescriptorsResult.get_Status
DESCRIPTORS_ERROR    GattDescriptorsResult.get_ProtocolError
DESCRIPTORS_LIST     GattDescriptorsResult.get_Descriptors
DESC_UUID            GattDescriptor.get_Uuid
DESC_HANDLE          GattDescriptor.get_AttributeHandle
DESC_READ            GattDescriptor.ReadValueWithCacheModeAsync
DESC_WRITE           GattDescriptor2.WriteValueWithResultAsync
READ_STATUS          GattReadResult.get_Status
READ_VALUE           GattReadResult.get_Value
READ_ERROR           GattReadResult2.get_ProtocolError
WRITE_STATUS         GattWriteResult.get_Status
WRITE_ERROR          GattWriteResult.get_ProtocolError
CHANGED_VALUE        GattValueChangedEventArgs.get_CharacteristicValue
INFORMATION_FROM     DeviceInformationStatics.CreateFromIdAsync
INFORMATION_ID       DeviceInformation.get_Id
INFORMATION_PAIRING  DeviceInformation2.get_Pairing
PAIRING_IS_PAIRED    DeviceInformationPairing.get_IsPaired
PAIRING_CAN_PAIR     DeviceInformationPairing.get_CanPair
PAIRING_CUSTOM       DeviceInformationPairing2.get_Custom
PAIRING_UNPAIR       DeviceInformationPairing2.UnpairAsync
CUSTOM_PAIR          DeviceInformationCustomPairing.PairWithProtectionLevelAsync
CUSTOM_ON_ASKED      DeviceInformationCustomPairing.add_PairingRequested
ASKED_ACCEPT         DevicePairingRequestedEventArgs.Accept
PAIR_STATUS          DevicePairingResult.get_Status
UNPAIR_STATUS        DeviceUnpairingResult.get_Status
BUFFER_CREATE        BufferFactory.Create
BUFFER_LENGTH        Buffer.get_Length
BUFFER_SET_LENGTH    Buffer.put_Length
CLOSE                Closable.Close
ASYNC_ERROR          AsyncInfo.get_ErrorCode
"""
# Callbacks: an event has a sender and arguments, a finished operation has a result.
CALLBACKS = """
FOUND_EVENT          BluetoothLEAdvertisementWatcher BluetoothLEAdvertisementReceivedEventArgs
SESSION_EVENT        GattSession GattSessionStatusChangedEventArgs
VALUE_EVENT          GattCharacteristic GattValueChangedEventArgs
RADIO_EVENT          Radio IInspectable
ASKED_EVENT          DeviceInformationCustomPairing DevicePairingRequestedEventArgs
ADAPTER_DONE         BluetoothAdapter
RADIO_DONE           Radio
DEVICE_DONE          BluetoothLEDevice
SESSION_DONE         GattSession
SERVICES_DONE        GattDeviceServicesResult
CHARACTERISTICS_DONE GattCharacteristicsResult
DESCRIPTORS_DONE     GattDescriptorsResult
READ_DONE            GattReadResult
WRITE_DONE           GattWriteResult
INFORMATION_DONE     DeviceInformation
PAIR_DONE            DevicePairingResult
UNPAIR_DONE          DeviceUnpairingResult
"""
EVENT, DONE = "{9de1c534-6ae1-11e0-84e1-18a905bcc53f}", "{fcdcf02c-e5d8-4478-915a-4d90b74b83a5}"
GENERIC = uuid.UUID("11f47ad5-7b73-42c0-abae-878b1e16adee") # WinRT's name space for the ids of generic types
text = "".join(open(f, encoding="utf-8-sig").read() for f in sorted(glob.glob(os.path.join(sys.argv[1], "*.0.h"))))


def identity(interface):
    m = re.search(rf"guid_v<winrt::[\w:]*::{interface}>\{{ 0x(\w+),0x(\w+),0x(\w+),\{{ ([^}}]+) \}}", text)
    a, b, c = (int(m[i], 16) for i in (1, 2, 3))
    return uuid.UUID(bytes_le=a.to_bytes(4, "little") + b.to_bytes(2, "little") + c.to_bytes(2, "little") + bytes(int(x, 16) for x in m[4].split(",")))


def signature(cls):
    if cls == "IInspectable": return "cinterface(IInspectable)"
    name, default = re.search(rf"default_interface<winrt::([\w:]*::{cls})>\{{ using type = winrt::([\w:]+); \}}", text).groups()
    return f"rc({name.replace('::', '.')};{{{identity(default.split('::')[-1])}}})"


def constant(name, kind, value): return f"pub const {name}: {kind} = {value}"
def listed(u): return "[" + ", ".join(f"0x{b:02x}" for b in u.bytes_le) + "]"


out = ["/// Generated by tools/winrt.py from the C++/WinRT headers of a Windows SDK. Do not edit.", "namespace bleed", "",
       "/// A WinRT method: the id of its interface, and its place in that interface's table.", "@derive(Copy)", "pub struct Method { id: [u8; 16], slot: u32 }", ""]
for name, method in (l.split() for l in METHODS.split("\n") if l):
    interface, method = method.split(".")
    body = re.search(rf"struct abi<winrt::[\w:]*::I{interface}>\s*\{{.*?noexcept = 0;\s*\}};", text, re.S)[0]
    names = re.findall(r"__stdcall (\w+)\(", body)
    assert "inspectable_abi" in body and body.count("struct abi<") == 1, interface
    out.append(constant(name, "Method", f"Method {{ id: {listed(identity('I' + interface))}, slot: {6 + names.index(method)} }}")) # after IInspectable's six
out += ["", "// The ids of the callbacks."]
for name, *types in (l.split() for l in CALLBACKS.split("\n") if l):
    of = f"pinterface({EVENT if len(types) == 2 else DONE};{';'.join(map(signature, types))})"
    out.append(constant(name, "[u8; 16]", listed(uuid.uuid5(GENERIC, of))))
open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "winrt.blood"), "w").write("\n".join(out) + "\n")
