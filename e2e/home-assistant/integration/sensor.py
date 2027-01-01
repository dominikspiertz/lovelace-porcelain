"""Made-up climate, battery, power and energy sensors."""

from collections.abc import Callable
from datetime import datetime, timedelta

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity, SensorStateClass
from homeassistant.config_entries import ConfigEntry
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.util import dt as dt_util

from .entity import MadeUpEntity
from .model import CONSUMERS, PICTURES, ROOMS, EnergyMeter, watts

SCAN_INTERVAL = timedelta(minutes=1)

UNITS = {
    SensorDeviceClass.BATTERY: "%",
    SensorDeviceClass.ENERGY: "kWh",
    SensorDeviceClass.HUMIDITY: "%",
    SensorDeviceClass.POWER: "W",
    SensorDeviceClass.TEMPERATURE: "°C",
}

# The device, its room, its name and the percentage. The silent one has none.
BATTERIES = [
    ("bedroom_window", "Bedroom", "Window contact", 71),
    ("hallway_motion", "Hallway", "Motion sensor", None),
    ("living_room_window", "Living Room", "Window contact", 9),
]

# The device that a consumer is, where it is not called like its switch.
DEVICES = {"desk_lamp": "office_desk"}


class Sensor(MadeUpEntity, SensorEntity):
    """A sensor that shows a function of the time."""

    _attr_should_poll = True

    def __init__(
        self,
        kind: SensorDeviceClass,
        device: tuple[str, str | None, str],
        read: Callable[[datetime], float | None],
        prefix: str = "",
    ) -> None:
        """Name the sensor after its device, or after the prefix, and what it measures."""
        key, area, name = device
        super().__init__(f"sensor.{prefix or key}_{kind}", area, name, key)
        self._attr_device_class = kind
        self._attr_native_unit_of_measurement = UNITS[kind]
        self._attr_state_class = SensorStateClass.MEASUREMENT
        self._read = read

        if kind is SensorDeviceClass.ENERGY:
            self._attr_state_class = SensorStateClass.TOTAL_INCREASING
        elif kind is SensorDeviceClass.BATTERY:
            self._attr_entity_category = EntityCategory.DIAGNOSTIC

    def update(self) -> None:
        """Read the value for now."""
        self._attr_native_value = self._read(dt_util.utcnow())
        self._attr_available = self._attr_native_value is not None


async def async_setup_entry(
    _: HomeAssistant, __: ConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    """Create all sensors."""
    kinds = SensorDeviceClass
    meter = ("meter", "Hallway", "Power meter")
    desk_lamp = ("office_desk", "Office", "Desk lamp")
    sensors = [
        Sensor(kinds.POWER, meter, lambda at: 2140 if PICTURES else round(watts("home", at)), "home"),
        Sensor(kinds.ENERGY, meter, EnergyMeter("home"), "home"),
        Sensor(kinds.POWER, desk_lamp, lambda at: round(watts("desk_lamp", at)), "desk_lamp"),
    ]
    sensors += [
        Sensor(kinds.ENERGY, (DEVICES.get(key, key), area, name), EnergyMeter(key), key)
        for key, (area, name, _) in CONSUMERS.items()
    ]
    sensors += [
        Sensor(kinds.BATTERY, (key, area, name), lambda _, percent=percent: percent)
        for key, area, name, percent in BATTERIES
    ]

    for key, room in ROOMS.items():
        device = (f"{key}_climate", room.name, "Climate sensor")
        sensors.append(Sensor(kinds.TEMPERATURE, device, room.temperature_at, key))
        sensors.append(Sensor(kinds.BATTERY, device, lambda _, room=room: room.battery))
        if room.humidity is not None:
            sensors.append(Sensor(kinds.HUMIDITY, device, room.humidity_at, key))

    async_add_entities(sensors, update_before_add=True)
